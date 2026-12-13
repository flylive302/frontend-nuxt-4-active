import type { SpikeLayerStat, SpikeRawStat, SpikeStatsSnapshot } from '~/types/livestream-spike';

function isVideoRtp(stat: SpikeRawStat): boolean {
  if (stat.type !== 'outbound-rtp' && stat.type !== 'inbound-rtp') return false;
  // Older Chromium WebViews report `mediaType` instead of `kind`.
  return (stat.kind ?? stat.mediaType) === 'video';
}

function perSecond(delta: number | null, ms: number): number | null {
  if (delta === null || ms <= 0 || delta < 0) return null;
  return (delta * 1000) / ms;
}

function delta(curr: number | undefined, prev: number | undefined): number | null {
  if (curr === undefined || prev === undefined) return null;
  return curr - prev;
}

function toLayer(curr: SpikeRawStat, prev: SpikeRawStat | undefined): SpikeLayerStat {
  const sending = curr.type === 'outbound-rtp';
  const ms = prev ? curr.timestamp - prev.timestamp : 0;
  const bytes = delta(sending ? curr.bytesSent : curr.bytesReceived, sending ? prev?.bytesSent : prev?.bytesReceived);
  const frames = delta(sending ? curr.framesEncoded : curr.framesDecoded, sending ? prev?.framesEncoded : prev?.framesDecoded);
  const bytesPerSecond = perSecond(bytes, ms);
  const framesPerSecond = perSecond(frames, ms);
  return {
    direction: sending ? 'send' : 'recv',
    rid: curr.rid ?? null,
    kbps: bytesPerSecond === null ? null : Math.round((bytesPerSecond * 8) / 1000),
    fps: framesPerSecond === null ? null : Math.round(framesPerSecond * 10) / 10,
    width: curr.frameWidth ?? null,
    height: curr.frameHeight ?? null,
    qualityLimitationReason: curr.qualityLimitationReason ?? null,
    active: curr.active ?? null,
    reportedFps: curr.framesPerSecond ?? null,
    implementation: curr.encoderImplementation ?? curr.decoderImplementation ?? null,
  };
}

function captureFps(curr: SpikeRawStat[], prevById: Map<string, SpikeRawStat>): number | null {
  const source = curr.find((s) => s.type === 'media-source' && (s.kind ?? s.mediaType) === 'video');
  if (!source) return null;
  const prev = prevById.get(source.id);
  const rate = perSecond(delta(source.frames, prev?.frames), prev ? source.timestamp - prev.timestamp : 0);
  if (rate !== null) return Math.round(rate * 10) / 10;
  return source.framesPerSecond ?? null;
}

function highestFps(layers: SpikeLayerStat[], direction: SpikeLayerStat['direction']): number | null {
  const rates = layers.filter((l) => l.direction === direction && l.fps !== null).map((l) => l.fps as number);
  return rates.length ? Math.max(...rates) : null;
}

export function toSpikeRawStats(report: RTCStatsReport): SpikeRawStat[] {
  return Array.from(report.values()) as SpikeRawStat[];
}

/** Two `getStats()` samples of one video producer or consumer → the numbers the spike page shows. */
export function reduceSpikeVideoStats(prev: SpikeRawStat[], curr: SpikeRawStat[]): SpikeStatsSnapshot {
  const prevById = new Map(prev.map((s) => [s.id, s]));
  const rtp = curr.filter(isVideoRtp).sort((a, b) => (a.rid ?? '').localeCompare(b.rid ?? ''));
  const layers = rtp.map((s) => toLayer(s, prevById.get(s.id)));
  const codecId = rtp.find((s) => s.codecId)?.codecId;
  const codec = curr.find((s) => s.type === 'codec' && s.id === codecId)?.mimeType ?? null;

  return {
    codec,
    encodeFps: highestFps(layers, 'send'),
    decodeFps: highestFps(layers, 'recv'),
    captureFps: captureFps(curr, prevById),
    layers,
  };
}
