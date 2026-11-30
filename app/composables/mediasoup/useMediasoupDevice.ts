import type { types as mediasoupTypes } from 'mediasoup-client';
import type { RtpCapabilities } from '~/types/room/audio';

// Lazy-loaded: mediasoup-client must NOT be statically imported because
// it uses the `debug` package which binds to the console —
// this crashes in Cloudflare Workers (workerd) runtime during SSR.
let _DeviceClass: typeof import('mediasoup-client')['Device'] | null = null;
async function getDeviceClass() {
  if (!_DeviceClass) {
    const mod = await import('mediasoup-client');
    _DeviceClass = mod.Device;
  }
  return _DeviceClass;
}

// CRITICAL: Module-level to be shared across all component instances

const device = ref<mediasoupTypes.Device | null>(null);

/**
 * Must be called before creating transports.
 */
export function useMediasoupDevice() {
  const isDeviceLoaded = computed(() => device.value?.loaded ?? false);

  /**
   * Must be called before creating transports.
   * 
   * @param rtpCapabilities - RTP capabilities from server
   * @throws {Error} If the device/browser doesn't support WebRTC
   */
  async function loadDevice(rtpCapabilities: RtpCapabilities): Promise<void> {
    if (device.value?.loaded) {
      return;
    }

    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser. Please use a modern browser like Chrome, Firefox, Safari, or Edge.');
    }

    try {
      const Device = await getDeviceClass();
      device.value = new Device();
      await device.value.load({ routerRtpCapabilities: rtpCapabilities });
    } catch (error) {
      if (error instanceof Error && error.name === 'UnsupportedError') {
        throw new Error('Audio is not supported on this device/browser. Please try using Chrome, Firefox, or Safari on a desktop or mobile device.');
      }
      throw error;
    }
  }

  function resetDevice(): void {
    device.value = null;
  }

  return {
    device,
    isDeviceLoaded,
    loadDevice,
    resetDevice,
  };
}
