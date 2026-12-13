import { ref, shallowRef } from 'vue';
import type { types as mediasoupTypes } from 'mediasoup-client';
import type { SpikeDecodeSource, SpikeDecodeTile, SpikeRawStat } from '~/types/livestream-spike';
import type { SpikeEmitAsync } from '~/composables/livestream/useLivestreamSpikeTransports';
import { createSpikeConsumer } from '~/composables/livestream/useLivestreamSpikeWatcher';
import { reduceSpikeVideoStats, toSpikeRawStats } from '~/composables/livestream/spikeStats';
import { createLogger } from '~/utils/logger';

const log = createLogger('[LivestreamSpike]');

export const SPIKE_DECODE_TILE_COUNT = 2;
const STATS_INTERVAL_MS = 1000;
const MSG_NOT_ATTACHED = 'Join as sender first';
const MSG_USED_ONCE =
  'Tiles were opened once this session — Leave and Join again (MSAB keeps closed streams running until leave)';
const MSG_NOTHING = 'Nothing to decode yet';

export interface SpikeDecodeContext {
  emitAsync: SpikeEmitAsync;
  device: mediasoupTypes.Device;
  roomId: string;
  createRecvTransport: () => Promise<mediasoupTypes.Transport>;
  ownProducerId: () => string | null;
}

export function pickDecodeSources(
  remoteIds: readonly string[],
  ownId: string | null,
  count: number,
): { producerId: string; source: SpikeDecodeSource }[] {
  const picked: { producerId: string; source: SpikeDecodeSource }[] = [];
  const newestFirst = [...remoteIds].reverse().slice(0, count);
  for (const producerId of newestFirst) picked.push({ producerId, source: 'remote' });
  if (picked.length === 0 && !ownId) return [];
  while (picked.length < count) {
    if (ownId) picked.push({ producerId: ownId, source: 'own' });
    else picked.push({ producerId: newestFirst[0]!, source: 'remote' });
  }
  return picked;
}

export function useLivestreamSpikeDecodes() {
  const tiles = shallowRef<SpikeDecodeTile[]>([]);
  const remoteProducerIds = ref<string[]>([]);
  const decodeError = ref<string | null>(null);
  const busy = ref(false);
  const usedThisSession = ref(false);

  let ctx: SpikeDecodeContext | null = null;
  let recvTransport: mediasoupTypes.Transport | null = null;
  let consumers: mediasoupTypes.Consumer[] = [];
  let prevRaw: (SpikeRawStat[] | null)[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let reading = false;
  let generation = 0;

  function closeConsumers(list: mediasoupTypes.Consumer[]): void {
    for (const consumer of list) {
      try {
        consumer.close();
      } catch (error) {
        log.warn('decode consumer close failed', error);
      }
    }
  }

  function stopTimer(): void {
    if (timer) clearInterval(timer);
    timer = null;
    reading = false;
  }

  async function readStatsTick(): Promise<void> {
    if (reading || consumers.length === 0) return;
    reading = true;
    const snapshotConsumers = consumers;
    try {
      const next = [...tiles.value];
      for (let i = 0; i < snapshotConsumers.length; i++) {
        const tile = next[i];
        const consumer = snapshotConsumers[i];
        if (!tile || !consumer) continue;
        try {
          const raw = toSpikeRawStats(await consumer.getStats());
          const stats = reduceSpikeVideoStats(prevRaw[i] ?? [], raw);
          prevRaw[i] = raw;
          next[i] = { ...tile, stats };
        } catch (error) {
          log.warn('decode stats read failed', error);
        }
      }
      // Tiles may have been closed or replaced while reading.
      if (consumers === snapshotConsumers) tiles.value = next;
    } finally {
      reading = false;
    }
  }

  function startTimer(): void {
    stopTimer();
    timer = setInterval(() => {
      void readStatsTick();
    }, STATS_INTERVAL_MS);
  }

  function attach(context: SpikeDecodeContext): void {
    ctx = context;
  }

  function noteRemoteProducer(id: string): void {
    if (!remoteProducerIds.value.includes(id)) remoteProducerIds.value = [...remoteProducerIds.value, id];
  }

  function forgetProducer(id: string): void {
    remoteProducerIds.value = remoteProducerIds.value.filter((existing) => existing !== id);
    if (!tiles.value.some((tile) => tile.producerId === id)) return;
    const keepConsumers: mediasoupTypes.Consumer[] = [];
    const keepTiles: SpikeDecodeTile[] = [];
    const keepRaw: (SpikeRawStat[] | null)[] = [];
    consumers.forEach((consumer, i) => {
      const tile = tiles.value[i];
      if (tile && tile.producerId === id) {
        closeConsumers([consumer]);
      } else if (tile) {
        keepConsumers.push(consumer);
        keepTiles.push(tile);
        keepRaw.push(prevRaw[i] ?? null);
      }
    });
    consumers = keepConsumers;
    prevRaw = keepRaw;
    tiles.value = keepTiles;
    if (keepConsumers.length === 0) stopTimer();
  }

  async function open(): Promise<void> {
    // GATE
    const context = ctx;
    if (!context) {
      decodeError.value = MSG_NOT_ATTACHED;
      return;
    }
    if (tiles.value.length > 0 || busy.value) return;
    if (usedThisSession.value) {
      decodeError.value = MSG_USED_ONCE;
      return;
    }
    const sources = pickDecodeSources(remoteProducerIds.value, context.ownProducerId(), SPIKE_DECODE_TILE_COUNT);
    if (sources.length === 0) {
      decodeError.value = MSG_NOTHING;
      return;
    }

    // EXECUTE
    const myGeneration = generation;
    busy.value = true;
    decodeError.value = null;
    // Set before the first consume: once a consume reached MSAB it cannot be undone.
    usedThisSession.value = true;
    const made: mediasoupTypes.Consumer[] = [];
    try {
      if (!recvTransport) {
        const created = await context.createRecvTransport();
        if (myGeneration !== generation) {
          created.close();
          return;
        }
        recvTransport = created;
      }
      for (const { producerId } of sources) {
        const consumer = await createSpikeConsumer(
          { emitAsync: context.emitAsync, device: context.device, transport: recvTransport, roomId: context.roomId },
          producerId,
          'video',
        );
        if (myGeneration !== generation) {
          if (consumer) made.push(consumer);
          closeConsumers(made);
          return;
        }
        if (!consumer) throw new Error('Receive transport closed');
        made.push(consumer);
      }
      consumers = made;
      prevRaw = made.map(() => null);
      tiles.value = made.map((consumer, index) => ({
        key: `${index}:${consumer.id}`,
        producerId: sources[index]!.producerId,
        source: sources[index]!.source,
        stream: new MediaStream([consumer.track]),
        stats: null,
      }));

      // REACT
      startTimer();
    } catch (error) {
      closeConsumers(made);
      if (myGeneration === generation) {
        tiles.value = [];
        decodeError.value = error instanceof Error ? error.message : String(error);
      }
    } finally {
      if (myGeneration === generation) busy.value = false;
    }
  }

  function close(): void {
    stopTimer();
    closeConsumers(consumers);
    consumers = [];
    prevRaw = [];
    tiles.value = [];
  }

  function detach(): void {
    generation++;
    close();
    try {
      recvTransport?.close();
    } catch (error) {
      log.warn('decode recv transport close failed', error);
    }
    recvTransport = null;
    ctx = null;
    remoteProducerIds.value = [];
    decodeError.value = null;
    busy.value = false;
    usedThisSession.value = false;
  }

  return {
    tiles,
    remoteProducerIds,
    decodeError,
    busy,
    usedThisSession,
    attach,
    noteRemoteProducer,
    forgetProducer,
    open,
    close,
    detach,
  };
}
