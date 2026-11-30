import type { Ref } from 'vue';
import type { AudioSocket } from '../room/useAudioSocket';
import { useMediasoupDevice } from './useMediasoupDevice';
import { useMediasoupTransports } from './useMediasoupTransports';
import { useMediasoupStreaming } from './useMediasoupStreaming';

/**
 * @param socket - Ref to the Socket.IO socket instance
 */
export function useMediasoup(socket: Ref<AudioSocket | null>) {
  const deviceComposable = useMediasoupDevice();
  const transportsComposable = useMediasoupTransports(socket);
  const streamingComposable = useMediasoupStreaming(socket);

  function cleanup(): void {
    streamingComposable.cleanup();
    transportsComposable.cleanup();
    deviceComposable.resetDevice();
  }

  return {
    device: deviceComposable.device,
    isDeviceLoaded: deviceComposable.isDeviceLoaded,
    loadDevice: deviceComposable.loadDevice,

    producerTransport: transportsComposable.producerTransport,
    consumerTransport: transportsComposable.consumerTransport,
    createTransports: transportsComposable.createTransports,
    onTransportExhausted: transportsComposable.onTransportExhausted,

    producer: streamingComposable.producer,
    consumers: streamingComposable.consumers,
    isProducing: streamingComposable.isProducing,
    isLocalMuted: streamingComposable.isLocalMuted,
    startAudio: streamingComposable.startAudio,
    stopAudio: streamingComposable.stopAudio,
    restartAudio: streamingComposable.restartAudio,
    isMicPipelineDead: streamingComposable.isMicPipelineDead,
    toggleLocalMute: streamingComposable.toggleLocalMute,
    reapplyMuteToProducer: streamingComposable.reapplyMuteToProducer,
    consumeProducer: streamingComposable.consumeProducer,
    stopConsumer: streamingComposable.stopConsumer,
    recoverPlayback: streamingComposable.recoverPlayback,
    probeAudioHealth: streamingComposable.probeAudioHealth,

    setVolume: streamingComposable.setVolume,
    getVolume: streamingComposable.getVolume,

    cleanup,
  };
}
