import { ref, shallowRef } from 'vue';
import type { types as mediasoupTypes } from 'mediasoup-client';
import type {
  AudioConsumePayload,
  AudioConsumeResponse,
  ConsumerResumePayload,
  ConsumerResumeResponse,
} from '~/types/room/audio';
import type {
  SpikeRawStat,
  VideoConsumePayload,
  VideoConsumeResponse,
} from '~/types/livestream-spike';
import type { SpikeEmitAsync } from '~/composables/livestream/useLivestreamSpikeTransports';
import { toSpikeRawStats } from '~/composables/livestream/spikeStats';
import { createLogger } from '~/utils/logger';

const log = createLogger('[LivestreamSpike]');

export interface SpikeWatchContext {
  emitAsync: SpikeEmitAsync;
  device: mediasoupTypes.Device;
  transport: mediasoupTypes.Transport;
  roomId: string;
}

interface AudioEntry {
  consumer: mediasoupTypes.Consumer;
  element: HTMLAudioElement;
}

export function useLivestreamSpikeWatcher() {
  const remoteVideoStream = shallowRef<MediaStream | null>(null);
  const needsTap = ref(false);

  let videoConsumer: mediasoupTypes.Consumer | null = null;
  const audioEntries = new Map<string, AudioEntry>();
  const inFlight = new Set<string>();

  async function createConsumer(
    ctx: SpikeWatchContext,
    producerId: string,
    kind: 'video' | 'audio',
  ): Promise<mediasoupTypes.Consumer | null> {
    const payload: VideoConsumePayload | AudioConsumePayload = {
      roomId: ctx.roomId,
      transportId: ctx.transport.id,
      producerId,
      rtpCapabilities: ctx.device.rtpCapabilities,
    };
    const response = await ctx.emitAsync<typeof payload, VideoConsumeResponse | AudioConsumeResponse>(
      `${kind}:consume`,
      payload,
    );
    if (!response.success || !response.data) throw new Error(response.error ?? `${kind}:consume refused`);
    if (ctx.transport.closed) return null;

    const consumer = await ctx.transport.consume({
      id: response.data.id,
      producerId,
      kind,
      rtpParameters: response.data.rtpParameters,
    });
    if (ctx.transport.closed) {
      consumer.close();
      return null;
    }

    const resumed = await ctx.emitAsync<ConsumerResumePayload, ConsumerResumeResponse>('consumer:resume', {
      roomId: ctx.roomId,
      consumerId: consumer.id,
    });
    if (!resumed.success) {
      consumer.close();
      throw new Error(resumed.error ?? 'consumer:resume refused');
    }
    if (ctx.transport.closed) {
      consumer.close();
      return null;
    }
    return consumer;
  }

  async function consumeVideo(ctx: SpikeWatchContext, producerId: string): Promise<void> {
    if (inFlight.has(producerId)) return;
    inFlight.add(producerId);
    try {
      const consumer = await createConsumer(ctx, producerId, 'video');
      if (!consumer) return;
      // Newest producer wins.
      videoConsumer?.close();
      videoConsumer = consumer;
      remoteVideoStream.value = new MediaStream([consumer.track]);
    } finally {
      inFlight.delete(producerId);
    }
  }

  async function consumeAudio(ctx: SpikeWatchContext, producerId: string): Promise<void> {
    if (inFlight.has(producerId) || audioEntries.has(producerId)) return;
    inFlight.add(producerId);
    try {
      const consumer = await createConsumer(ctx, producerId, 'audio');
      if (!consumer) return;
      const element = new Audio();
      element.srcObject = new MediaStream([consumer.track]);
      audioEntries.set(producerId, { consumer, element });
      try {
        await element.play();
      } catch (error) {
        if (error instanceof DOMException && error.name === 'NotAllowedError') needsTap.value = true;
        else log.warn('audio play failed', error);
      }
    } finally {
      inFlight.delete(producerId);
    }
  }

  function releaseAudio(entry: AudioEntry): void {
    entry.consumer.close();
    entry.element.pause();
    entry.element.srcObject = null;
  }

  function closeProducer(producerId: string): void {
    if (videoConsumer?.producerId === producerId) {
      videoConsumer.close();
      videoConsumer = null;
      remoteVideoStream.value = null;
    }
    const entry = audioEntries.get(producerId);
    if (entry) {
      releaseAudio(entry);
      audioEntries.delete(producerId);
    }
  }

  async function resumeAudio(): Promise<void> {
    let allPlayed = true;
    for (const { element } of audioEntries.values()) {
      try {
        await element.play();
      } catch {
        allPlayed = false;
      }
    }
    needsTap.value = !allPlayed;
  }

  async function readStats(): Promise<SpikeRawStat[] | null> {
    if (!videoConsumer) return null;
    return toSpikeRawStats(await videoConsumer.getStats());
  }

  function stop(): void {
    try {
      videoConsumer?.close();
      for (const entry of audioEntries.values()) releaseAudio(entry);
    } catch (error) {
      log.warn('stop failed', error);
    }
    videoConsumer = null;
    audioEntries.clear();
    inFlight.clear();
    remoteVideoStream.value = null;
    needsTap.value = false;
  }

  return { remoteVideoStream, needsTap, consumeVideo, consumeAudio, closeProducer, resumeAudio, readStats, stop };
}
