import { ref } from 'vue';
import type { types as mediasoupTypes } from 'mediasoup-client';
import { useAudioSocket } from '~/composables/room/useAudioSocket';
import { useRoomStore } from '~/stores/room';
import { DEFAULT_SEAT_COUNT } from '~/constants/room';
import { createEmitAsync } from '~/utils/socket';
import { createLogger } from '~/utils/logger';
import type { JoinRoomResponse, NewProducerEvent, ProducerClosedEvent, AudioSocket } from '~/types/room/audio';
import type {
  SpikePhase,
  SpikeRawStat,
  SpikeRole,
  SpikeStatsSnapshot,
  SpikeVideoSettings,
  VideoProducerEvent,
} from '~/types/livestream-spike';
import { SPIKE_DEFAULT_VIDEO_SETTINGS } from './spikeEncodings';
import { reduceSpikeVideoStats } from './spikeStats';
import {
  createSpikeDevice,
  createSpikeRecvTransport,
  createSpikeSendTransport,
} from './useLivestreamSpikeTransports';
import { useLivestreamSpikeSender } from './useLivestreamSpikeSender';
import { useLivestreamSpikeWatcher, type SpikeWatchContext } from './useLivestreamSpikeWatcher';

const log = createLogger('[LivestreamSpike]');

type SocketHandler = Parameters<AudioSocket['on']>[1];

const STATS_INTERVAL_MS = 1000;
const NO_VIDEO_CODEC_MESSAGE =
  'No video codec in this Room — is it on LIVESTREAM_SPIKE_ROOM_IDS and created after the flag was set?';
const VIDEO_DISABLED_ERROR = 'livestream_video_disabled';
const VIDEO_DISABLED_HINT =
  'flag off, Room not on the spike list, an edge Room, or the Room was created before the flag — use a Room nobody opened since MSAB started with the flag';

class JoinCancelledError extends Error {}

function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes(VIDEO_DISABLED_ERROR) ? `${message} (${VIDEO_DISABLED_HINT})` : message;
}

export function useLivestreamSpike() {
  const phase = ref<SpikePhase>('idle');
  const role = ref<SpikeRole>('send');
  const lastError = ref<string | null>(null);
  const settings = ref<SpikeVideoSettings>({ ...SPIKE_DEFAULT_VIDEO_SETTINGS });
  const stats = ref<SpikeStatsSnapshot | null>(null);

  const { socket } = useAudioSocket();
  const roomStore = useRoomStore();
  const emitAsync = createEmitAsync(socket);
  const sender = useLivestreamSpikeSender();
  const watcher = useLivestreamSpikeWatcher();

  let joinedRoomId: string | null = null;
  let generation = 0;
  let transport: mediasoupTypes.Transport | null = null;
  let statsTimer: ReturnType<typeof setInterval> | null = null;
  let statsInFlight = false;
  let prevRaw: SpikeRawStat[] | null = null;
  let registered: { event: string; handler: SocketHandler }[] = [];

  async function join(roomId: string, nextRole: SpikeRole): Promise<void> {
    // GATE
    const id = roomId.trim();
    const gateError = checkJoinGate(id, nextRole);
    if (gateError) {
      lastError.value = gateError;
      return;
    }
    lastError.value = null;

    // EXECUTE
    const myGeneration = ++generation;
    const assertActive = (): void => {
      if (myGeneration !== generation) throw new JoinCancelledError('Join cancelled');
    };
    role.value = nextRole;
    phase.value = 'joining';
    try {
      const response = await emitAsync<{ roomId: string; seatCount: number }, JoinRoomResponse>(
        'room:join',
        { roomId: id, seatCount: DEFAULT_SEAT_COUNT },
      );
      if (myGeneration !== generation) {
        // leave() ran before the ack, when there was no Room to leave yet.
        if (!response.error) socket.value?.emit('room:leave', { roomId: id });
        return;
      }
      if (response.error || !response.rtpCapabilities) {
        throw new Error(response.error ?? 'Join returned no rtpCapabilities');
      }
      joinedRoomId = id;
      const device = await createSpikeDevice(response.rtpCapabilities);
      assertActive();
      if (nextRole === 'send') await startSending(device, id, assertActive);
      else await startWatching(device, id, response, assertActive);
      assertActive();
    } catch (error) {
      // A cancelled join was already torn down; a second teardown could kill a newer session.
      if (myGeneration !== generation) return;
      teardown(true);
      lastError.value = errorText(error);
      return;
    }
    phase.value = 'live';

    // REACT
    startStatsTimer();
  }

  async function leave(): Promise<void> {
    if (phase.value === 'idle' && joinedRoomId === null) return;
    phase.value = 'leaving';
    teardown(true);
  }

  async function switchCamera(): Promise<void> {
    // GATE
    if (phase.value !== 'live' || role.value !== 'send') return;
    // EXECUTE
    try {
      await sender.switchCamera();
      resetStats();
    } catch (error) {
      lastError.value = errorText(error);
    }
  }

  async function applySettings(next: SpikeVideoSettings): Promise<void> {
    settings.value = next;
    // GATE
    if (phase.value !== 'live' || role.value !== 'send' || !transport) return;
    // EXECUTE
    try {
      await sender.republish(transport, next);
      resetStats();
    } catch (error) {
      lastError.value = errorText(error);
    }
  }

  async function resumeAudio(): Promise<void> {
    try {
      await watcher.resumeAudio();
    } catch (error) {
      lastError.value = errorText(error);
    }
  }

  function checkJoinGate(roomId: string, nextRole: SpikeRole): string | null {
    if (phase.value !== 'idle') return 'Already joined — leave first';
    if (!/^\d+$/.test(roomId)) return 'Room id must be digits only';
    if (!socket.value?.connected) return 'Socket not connected — log in first';
    if (roomStore.currentRoom) return "Leave your app Room first — the spike shares the app's socket";
    if (typeof RTCPeerConnection === 'undefined') return 'WebRTC is not available in this browser';
    if (nextRole === 'send' && !navigator.mediaDevices?.getUserMedia) return 'Camera access is not available here';
    return null;
  }

  async function startSending(
    device: mediasoupTypes.Device,
    roomId: string,
    assertActive: () => void,
  ): Promise<void> {
    if (!device.canProduce('video')) throw new Error(NO_VIDEO_CODEC_MESSAGE);
    transport = await createSpikeSendTransport(emitAsync, device, roomId);
    assertActive();
    registerListener('disconnect', onDisconnect);
    await sender.start(transport, settings.value);
  }

  async function startWatching(
    device: mediasoupTypes.Device,
    roomId: string,
    response: JoinRoomResponse,
    assertActive: () => void,
  ): Promise<void> {
    if (!device.rtpCapabilities.codecs?.some((codec) => codec.kind === 'video')) {
      lastError.value = NO_VIDEO_CODEC_MESSAGE;
    }
    transport = await createSpikeRecvTransport(emitAsync, device, roomId);
    assertActive();
    const ctx: SpikeWatchContext = { emitAsync, device, transport, roomId };
    registerWatcherListeners(ctx);
    for (const producer of response.existingProducers ?? []) {
      watcher.consumeAudio(ctx, producer.producerId).catch(reportError);
    }
  }

  function registerWatcherListeners(ctx: SpikeWatchContext): void {
    const onVideoNew = (event: VideoProducerEvent): void => {
      watcher.consumeVideo(ctx, event.producerId).catch(reportError);
    };
    const onVideoClosed = (event: VideoProducerEvent): void => watcher.closeProducer(event.producerId);
    const onAudioNew = (event: NewProducerEvent): void => {
      watcher.consumeAudio(ctx, event.producerId).catch(reportError);
    };
    const onAudioClosed = (event: ProducerClosedEvent): void => watcher.closeProducer(event.producerId);
    registerListener('video:newProducer', onVideoNew);
    registerListener('video:producerClosed', onVideoClosed);
    registerListener('audio:newProducer', onAudioNew);
    registerListener('audio:producerClosed', onAudioClosed);
    registerListener('disconnect', onDisconnect);
  }

  function onDisconnect(): void {
    teardown(false);
    lastError.value = 'Socket disconnected — join again';
  }

  function reportError(error: unknown): void {
    lastError.value = errorText(error);
  }

  function registerListener(event: string, handler: SocketHandler): void {
    socket.value?.on(event, handler);
    registered.push({ event, handler });
  }

  function startStatsTimer(): void {
    stopStatsTimer();
    statsTimer = setInterval(() => {
      if (statsInFlight) return;
      statsInFlight = true;
      const read = role.value === 'send' ? sender.readStats() : watcher.readStats();
      read
        .then((raw) => {
          if (!raw || phase.value !== 'live') return;
          stats.value = reduceSpikeVideoStats(prevRaw ?? [], raw);
          prevRaw = raw;
        })
        .catch((error: unknown) => log.warn('stats read failed', error))
        .finally(() => {
          statsInFlight = false;
        });
    }, STATS_INTERVAL_MS);
  }

  function stopStatsTimer(): void {
    if (statsTimer) clearInterval(statsTimer);
    statsTimer = null;
  }

  function resetStats(): void {
    prevRaw = null;
    stats.value = null;
  }

  function teardown(emitLeave: boolean): void {
    generation++;
    stopStatsTimer();
    for (const { event, handler } of registered) socket.value?.off(event, handler);
    registered = [];
    sender.stop();
    watcher.stop();
    transport?.close();
    transport = null;
    resetStats();
    if (emitLeave && joinedRoomId) socket.value?.emit('room:leave', { roomId: joinedRoomId });
    joinedRoomId = null;
    phase.value = 'idle';
  }

  return {
    phase,
    role,
    lastError,
    settings,
    stats,
    previewStream: sender.previewStream,
    facing: sender.facing,
    captureInfo: sender.captureInfo,
    remoteVideoStream: watcher.remoteVideoStream,
    needsTap: watcher.needsTap,
    join,
    leave,
    switchCamera,
    applySettings,
    resumeAudio,
  };
}
