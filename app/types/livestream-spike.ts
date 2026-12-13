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
  /** outbound-rtp: false while a simulcast layer is paused. */
  active?: boolean;
  /** The browser's own per-row rate — a cross-check on the page's delta math. */
  framesPerSecond?: number;
  encoderImplementation?: string;
  decoderImplementation?: string;
  /** media-source: frames the capture track delivered. */
  frames?: number;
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
  active: boolean | null;
  /** `framesPerSecond` as the browser reports it. */
  reportedFps: number | null;
  /** `encoderImplementation` / `decoderImplementation`, e.g. `libvpx` (software) or `ExternalEncoder` (hardware). */
  implementation: string | null;
}

export interface SpikeStatsSnapshot {
  /** e.g. `video/VP8`. */
  codec: string | null;
  /** Highest frame rate across sent layers. */
  encodeFps: number | null;
  /** Highest frame rate across received streams. */
  decodeFps: number | null;
  /** Frames per second the sent track delivered to the encoder (media-source row). */
  captureFps: number | null;
  layers: SpikeLayerStat[];
}

/** One WebGL pass over the camera picture. Built by `spikeBeautyRenderer.ts`; faked in tests. */
export interface SpikeFilterRenderer {
  /** The filtered picture, from `canvas.captureStream()`. Sent in place of the camera track while the filter is on. */
  readonly outputTrack: MediaStreamTrack;
  /** Size the shader runs at: the camera frame size, already rotated to portrait. */
  readonly width: number;
  readonly height: number;
  /** Which loop drives `start()`: one draw per camera frame, or a 30 fps-capped animation-frame fallback. */
  readonly loop: 'video-frame' | 'animation-frame';
  /** Speed check only: upload the current camera frame, draw, wait for the GPU to finish. Returns the milliseconds that took. */
  measureFrame(): number;
  /** Begin drawing every camera frame into `outputTrack`. */
  start(): void;
  /** Frames drawn since `start()`; never goes down. */
  framesDrawn(): number;
  /** Stop the loop, stop `outputTrack`, release the GL context and the hidden video. Never stops the camera track. Safe to call twice. */
  dispose(): void;
}

export type SpikeFilterRendererFactory = (cameraTrack: MediaStreamTrack) => Promise<SpikeFilterRenderer>;

export interface SpikeFilterSpeedResult {
  pass: boolean;
  /** Frames per second the shader can hold, from the 90th-percentile frame time; `null` when too few frames were measured. */
  fps: number | null;
  samples: number;
  width: number;
  height: number;
  /** One line for the page, e.g. `31.2 fps ≥ 24 at 540×960 — pass`. */
  reason: string;
}

export type SpikeFilterState = 'off' | 'checking' | 'on';

/** What `useLivestreamSpikeFilter` needs from the sender to swap the sent track. */
export interface SpikeFilterTarget {
  cameraTrack: MediaStreamTrack;
  /** `producer.replaceTrack`. The producer must be made with `stopTracks: false`, or the swap stops the camera feeding the filter. */
  replaceTrack: (track: MediaStreamTrack) => Promise<void>;
}

/** `own` = the sender's own video producer consumed back (loopback); `remote` = another sender in the same Room. */
export type SpikeDecodeSource = 'own' | 'remote';

export interface SpikeDecodeTile {
  /** Unique per tile; the same producer may fill both tiles. */
  key: string;
  producerId: string;
  source: SpikeDecodeSource;
  stream: MediaStream;
  stats: SpikeStatsSnapshot | null;
}
