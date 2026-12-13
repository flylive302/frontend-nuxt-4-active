import { ref, shallowRef } from 'vue';
import type { types as mediasoupTypes } from 'mediasoup-client';
import type { SpikeFacing, SpikeRawStat, SpikeVideoSettings } from '~/types/livestream-spike';
import { buildSpikeEncodings, buildSpikeVideoConstraints } from '~/composables/livestream/spikeEncodings';
import { toSpikeRawStats } from '~/composables/livestream/spikeStats';
import { createLogger } from '~/utils/logger';

const log = createLogger('[LivestreamSpike]');

const GOOGLE_START_BITRATE_KBPS = 1000;

function describeCapture(track: MediaStreamTrack, facing: SpikeFacing): string {
  const s = track.getSettings();
  const size = s.width && s.height ? `${s.width}×${s.height}` : 'unknown size';
  const fps = s.frameRate ? ` @ ${Math.round(s.frameRate)} fps` : '';
  return `${size}${fps} · ${facing}`;
}

export function useLivestreamSpikeSender() {
  const previewStream = shallowRef<MediaStream | null>(null);
  const facing = ref<SpikeFacing>('user');
  const captureInfo = ref<string | null>(null);

  let micTrack: MediaStreamTrack | null = null;
  let camTrack: MediaStreamTrack | null = null;
  let micProducer: mediasoupTypes.Producer | null = null;
  let videoProducer: mediasoupTypes.Producer | null = null;
  let lastSettings: SpikeVideoSettings | null = null;

  async function openCamera(settings: SpikeVideoSettings, side: SpikeFacing): Promise<MediaStreamTrack> {
    const stream = await navigator.mediaDevices.getUserMedia({ video: buildSpikeVideoConstraints(settings, side) });
    const track = stream.getVideoTracks()[0];
    if (!track) throw new Error('No camera track');
    return track;
  }

  function showCamera(track: MediaStreamTrack): void {
    camTrack = track;
    previewStream.value = new MediaStream([track]);
    captureInfo.value = describeCapture(track, facing.value);
  }

  async function produceVideo(transport: mediasoupTypes.Transport, settings: SpikeVideoSettings): Promise<void> {
    const track = await openCamera(settings, facing.value);
    camTrack = track;
    try {
      videoProducer = await transport.produce({
        track,
        encodings: buildSpikeEncodings(settings),
        codecOptions: { videoGoogleStartBitrate: GOOGLE_START_BITRATE_KBPS },
        // replaceTrack() would otherwise stop the camera that feeds the beauty filter.
        // Every camera stop in this file is explicit, so nothing else changes.
        stopTracks: false,
      });
    } catch (error) {
      track.stop();
      camTrack = null;
      throw error;
    }
    showCamera(track);
  }

  async function start(transport: mediasoupTypes.Transport, settings: SpikeVideoSettings): Promise<void> {
    lastSettings = settings;
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micTrack = micStream.getAudioTracks()[0] ?? null;
      if (!micTrack) throw new Error('No microphone track');
      micProducer = await transport.produce({ track: micTrack });
      await produceVideo(transport, settings);
    } catch (error) {
      stop();
      throw error;
    }
  }

  async function switchCamera(): Promise<void> {
    if (!videoProducer || !lastSettings) throw new Error('Not publishing video');
    const previousFacing = facing.value;
    const previousTrack = camTrack;
    facing.value = previousFacing === 'user' ? 'environment' : 'user';
    // Many Android phones can hold only one camera open.
    previousTrack?.stop();
    try {
      const track = await openCamera(lastSettings, facing.value);
      await videoProducer.replaceTrack({ track });
      showCamera(track);
    } catch (error) {
      facing.value = previousFacing;
      // The old track is already stopped: reopen it so the stream keeps going.
      try {
        const track = await openCamera(lastSettings, previousFacing);
        await videoProducer.replaceTrack({ track });
        showCamera(track);
      } catch (restoreError) {
        log.warn('camera restore failed', restoreError);
      }
      throw error;
    }
  }

  async function republish(transport: mediasoupTypes.Transport, settings: SpikeVideoSettings): Promise<void> {
    lastSettings = settings;
    // MSAB has no video close event: the old server producer idles until leave; watchers keep only the newest.
    videoProducer?.close();
    videoProducer = null;
    camTrack?.stop();
    camTrack = null;
    await produceVideo(transport, settings);
  }

  async function replaceVideoTrack(track: MediaStreamTrack): Promise<void> {
    if (!videoProducer) throw new Error('Not publishing video');
    await videoProducer.replaceTrack({ track });
  }

  function cameraTrack(): MediaStreamTrack | null {
    return camTrack;
  }

  function videoProducerId(): string | null {
    return videoProducer?.id ?? null;
  }

  async function readStats(): Promise<SpikeRawStat[] | null> {
    if (!videoProducer) return null;
    return toSpikeRawStats(await videoProducer.getStats());
  }

  function stop(): void {
    try {
      videoProducer?.close();
      micProducer?.close();
      camTrack?.stop();
      micTrack?.stop();
    } catch (error) {
      log.warn('stop failed', error);
    }
    videoProducer = null;
    micProducer = null;
    camTrack = null;
    micTrack = null;
    previewStream.value = null;
    captureInfo.value = null;
  }

  return {
    previewStream, facing, captureInfo, start, switchCamera, republish, readStats, stop,
    replaceVideoTrack, cameraTrack, videoProducerId,
  };
}
