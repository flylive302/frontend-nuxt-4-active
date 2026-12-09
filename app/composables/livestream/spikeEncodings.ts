import type { types as mediasoupTypes } from 'mediasoup-client';
import type { SpikeCaptureSize, SpikeFacing, SpikeVideoSettings } from '~/types/livestream-spike';

export const SPIKE_CAPTURE_SIZES: readonly SpikeCaptureSize[] = [
  { label: '360×640', width: 360, height: 640, topLayerBitrate: 600_000 },
  { label: '540×960', width: 540, height: 960, topLayerBitrate: 1_200_000 },
  { label: '720×1280', width: 720, height: 1280, topLayerBitrate: 2_000_000 },
];

// mediasoup-client forces one temporal-layer count across all simulcast streams anyway.
const SPIKE_SCALABILITY_MODE = 'L1T3';

function findSize(sizeLabel: string): SpikeCaptureSize {
  const size = SPIKE_CAPTURE_SIZES.find((s) => s.label === sizeLabel);
  if (!size) throw new Error(`Unknown capture size: ${sizeLabel}`);
  return size;
}

export const SPIKE_FRAME_RATE = 30;

export const SPIKE_DEFAULT_VIDEO_SETTINGS: SpikeVideoSettings = {
  sizeLabel: '540×960',
  simulcast: false,
  layers: 1,
};

export function buildSpikeVideoConstraints(settings: SpikeVideoSettings, facing: SpikeFacing): MediaTrackConstraints {
  const size = findSize(settings.sizeLabel);
  // Chromium matches constraints against the sensor's landscape formats and rotates
  // frames afterwards, so a portrait ask (540 wide) would pick a cropped format.
  return {
    width: { ideal: size.height },
    height: { ideal: size.width },
    frameRate: { ideal: SPIKE_FRAME_RATE, max: SPIKE_FRAME_RATE },
    facingMode: { ideal: facing },
  };
}

export function buildSpikeEncodings(settings: SpikeVideoSettings): mediasoupTypes.RtpEncodingParameters[] {
  const size = findSize(settings.sizeLabel);
  if (!settings.simulcast) return [{ maxBitrate: size.topLayerBitrate }];

  // mediasoup expects simulcast encodings lowest resolution first.
  const encodings: mediasoupTypes.RtpEncodingParameters[] = [];
  for (let step = settings.layers - 1; step >= 0; step--) {
    const scale = 2 ** step;
    encodings.push({
      scaleResolutionDownBy: scale,
      // A layer at half the width and height carries about a quarter of the pixels.
      maxBitrate: Math.round(size.topLayerBitrate / (scale * scale)),
      scalabilityMode: SPIKE_SCALABILITY_MODE,
    });
  }
  return encodings;
}
