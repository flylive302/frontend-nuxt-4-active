import type { types as mediasoupTypes } from 'mediasoup-client';
import type {
  AudioProducePayload,
  AudioProduceResponse,
  DtlsParameters,
  RtpCapabilities,
  TransportConnectResponse,
  TransportCreatePayload,
  TransportCreateResponse,
} from '~/types/room/audio';
import type { VideoProducePayload, VideoProduceResponse } from '~/types/livestream-spike';
import type { createEmitAsync } from '~/utils/socket';

export type SpikeEmitAsync = ReturnType<typeof createEmitAsync>;

type ProduceParams = {
  kind: mediasoupTypes.MediaKind;
  rtpParameters: mediasoupTypes.RtpParameters;
  appData: mediasoupTypes.AppData;
};

/**
 * The spike's own Device. The shared `useMediasoupDevice()` one is module-level and
 * keeps the first Room's capabilities, which after an Audio Room visit are opus-only.
 * Lazily imported: mediasoup-client's `debug` dependency must not load at boot.
 */
export async function createSpikeDevice(rtpCapabilities: RtpCapabilities): Promise<mediasoupTypes.Device> {
  const { Device } = await import('mediasoup-client');
  const device = new Device();
  await device.load({ routerRtpCapabilities: rtpCapabilities });
  return device;
}

/** Send-transport `produce` listener: audio → `audio:produce` (mic), video → `video:produce`. */
export function createSpikeProduceListener(emitAsync: SpikeEmitAsync, roomId: string, transportId: string) {
  return (
    { kind, rtpParameters }: ProduceParams,
    callback: (params: { id: string }) => void,
    errback: (error: Error) => void,
  ): void => {
    const request = kind === 'video'
      ? emitAsync<VideoProducePayload, VideoProduceResponse>('video:produce', {
        roomId, transportId, kind: 'video', rtpParameters,
      })
      : emitAsync<AudioProducePayload, AudioProduceResponse>('audio:produce', {
        roomId, transportId, kind: 'audio', rtpParameters, source: 'mic',
      });

    request
      .then((response) => {
        if (!response.success || !response.data) {
          errback(new Error(response.error ?? `${kind} produce failed`));
          return;
        }
        callback({ id: response.data.id });
      })
      .catch(errback);
  };
}

function createSpikeConnectListener(emitAsync: SpikeEmitAsync, roomId: string, transportId: string) {
  return (
    { dtlsParameters }: { dtlsParameters: DtlsParameters },
    callback: () => void,
    errback: (error: Error) => void,
  ): void => {
    emitAsync<object, TransportConnectResponse>('transport:connect', { roomId, transportId, dtlsParameters })
      .then((response) => {
        if (!response.success) {
          errback(new Error(response.error ?? 'Transport connect failed'));
          return;
        }
        callback();
      })
      .catch(errback);
  };
}

async function requestTransport(
  emitAsync: SpikeEmitAsync,
  type: TransportCreatePayload['type'],
  roomId: string,
) {
  const response = await emitAsync<TransportCreatePayload, TransportCreateResponse>('transport:create', { type, roomId });
  if (!response.success || !response.data) {
    throw new Error(response.error ?? `Failed to create ${type} transport`);
  }
  return response.data;
}

/** MSAB allows two transports per client: create at most one of each. */
export async function createSpikeSendTransport(
  emitAsync: SpikeEmitAsync,
  device: mediasoupTypes.Device,
  roomId: string,
): Promise<mediasoupTypes.Transport> {
  const data = await requestTransport(emitAsync, 'producer', roomId);
  const transport = device.createSendTransport({
    id: data.id,
    iceParameters: data.iceParameters,
    iceCandidates: data.iceCandidates,
    dtlsParameters: data.dtlsParameters,
    iceServers: data.iceServers,
  });
  transport.on('connect', createSpikeConnectListener(emitAsync, roomId, transport.id));
  transport.on('produce', createSpikeProduceListener(emitAsync, roomId, transport.id));
  return transport;
}

export async function createSpikeRecvTransport(
  emitAsync: SpikeEmitAsync,
  device: mediasoupTypes.Device,
  roomId: string,
): Promise<mediasoupTypes.Transport> {
  const data = await requestTransport(emitAsync, 'consumer', roomId);
  const transport = device.createRecvTransport({
    id: data.id,
    iceParameters: data.iceParameters,
    iceCandidates: data.iceCandidates,
    dtlsParameters: data.dtlsParameters,
    iceServers: data.iceServers,
  });
  transport.on('connect', createSpikeConnectListener(emitAsync, roomId, transport.id));
  return transport;
}
