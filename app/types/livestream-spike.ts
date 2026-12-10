import type { MediaResponse, RtpCapabilities, RtpParameters } from '~/types/room/audio';

export type SpikeRole = 'send' | 'watch';

export type SpikeFacing = 'user' | 'environment';

export type SpikeLayerCount = 1 | 2 | 3;

/** Portrait size as the page names it; `topLayerBitrate` is bits per second for the full-size layer. */
export interface SpikeCaptureSize {
  label: string;
  width: number;
  height: number;
  topLayerBitrate: number;
}

export interface SpikeVideoSettings {
  /** A `SpikeCaptureSize.label`. */
  sizeLabel: string;
  simulcast: boolean;
  /** Ignored while `simulcast` is false. */
  layers: SpikeLayerCount;
}

export type SpikePhase = 'idle' | 'joining' | 'live' | 'leaving';

export interface VideoProducePayload {
  roomId: string;
  transportId: string;
  kind: 'video';
  rtpParameters: RtpParameters;
}

export type VideoProduceResponse = MediaResponse<{ id: string }>;

export interface VideoConsumePayload {
  roomId: string;
  transportId: string;
  producerId: string;
  rtpCapabilities: RtpCapabilities;
}

export interface VideoConsumeData {
  id: string;
  producerId: string;
  kind: 'video';
  rtpParameters: RtpParameters;
}

export type VideoConsumeResponse = MediaResponse<VideoConsumeData>;

/** `video:newProducer` / `video:producerClosed`. `userId` is a string here; audio sends a number. */
export interface VideoProducerEvent {
  producerId: string;
  userId: string;
}

/** The fields read from one `RTCStatsReport` row. */
export interface SpikeRawStat {
  id: string;
  type: string;
  timestamp: number;
  kind?: string;
  mediaType?: string;
  rid?: string;
  codecId?: string;
  mimeType?: string;
  bytesSent?: number;
  bytesReceived?: number;
  framesEncoded?: number;
  framesDecoded?: number;
  frameWidth?: number;
  frameHeight?: number;
  qualityLimitationReason?: string;
}

export interface SpikeLayerStat {
  direction: 'send' | 'recv';
  /** `null` for a single, non-simulcast stream. */
  rid: string | null;
  kbps: number | null;
  fps: number | null;
  width: number | null;
  height: number | null;
  qualityLimitationReason: string | null;
}

export interface SpikeStatsSnapshot {
  /** e.g. `video/VP8`. */
  codec: string | null;
  /** Highest frame rate across sent layers. */
  encodeFps: number | null;
  /** Highest frame rate across received streams. */
  decodeFps: number | null;
  layers: SpikeLayerStat[];
}
