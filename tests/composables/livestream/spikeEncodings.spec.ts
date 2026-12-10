import { describe, it, expect } from 'vitest'
import {
  buildSpikeEncodings,
  buildSpikeVideoConstraints,
  SPIKE_CAPTURE_SIZES,
} from '../../../app/composables/livestream/spikeEncodings'
import type { SpikeLayerCount } from '../../../app/types/livestream-spike'

describe('buildSpikeVideoConstraints', () => {
  it('asks the camera for the size in its own landscape order, at 30 fps, facing the chosen way', () => {
    expect(buildSpikeVideoConstraints({ sizeLabel: '540×960', simulcast: false, layers: 1 }, 'environment')).toEqual({
      width: { ideal: 960 },
      height: { ideal: 540 },
      frameRate: { ideal: 30, max: 30 },
      facingMode: { ideal: 'environment' },
    })
  })

  it('offers 360×640, 540×960 and 720×1280', () => {
    expect(SPIKE_CAPTURE_SIZES.map((s) => s.label)).toEqual(['360×640', '540×960', '720×1280'])
  })
})

describe('spike bitrates against the 3 Mbps spike-Room ingress cap', () => {
  it('keeps every size and layer count, plus the mic, under the cap', () => {
    const cap = 3_000_000
    const mic = 64_000
    for (const size of SPIKE_CAPTURE_SIZES) {
      for (const layers of [1, 2, 3] as SpikeLayerCount[]) {
        const sum = buildSpikeEncodings({ sizeLabel: size.label, simulcast: true, layers })
          .reduce((total, e) => total + (e.maxBitrate ?? 0), 0)
        expect(sum + mic, `${size.label} × ${layers}`).toBeLessThan(cap)
      }
    }
  })
})

describe('buildSpikeEncodings', () => {
  it('sends one stream at the size’s full bitrate when simulcast is off', () => {
    expect(buildSpikeEncodings({ sizeLabel: '540×960', simulcast: false, layers: 3 })).toEqual([
      { maxBitrate: 1_200_000 },
    ])
  })

  it('orders simulcast layers smallest first, each a quarter of the bitrate of the next', () => {
    expect(buildSpikeEncodings({ sizeLabel: '720×1280', simulcast: true, layers: 3 })).toEqual([
      { scaleResolutionDownBy: 4, maxBitrate: 125_000, scalabilityMode: 'L1T3' },
      { scaleResolutionDownBy: 2, maxBitrate: 500_000, scalabilityMode: 'L1T3' },
      { scaleResolutionDownBy: 1, maxBitrate: 2_000_000, scalabilityMode: 'L1T3' },
    ])
  })

  it('drops the smallest layers first when fewer layers are asked for', () => {
    expect(buildSpikeEncodings({ sizeLabel: '360×640', simulcast: true, layers: 2 })).toEqual([
      { scaleResolutionDownBy: 2, maxBitrate: 150_000, scalabilityMode: 'L1T3' },
      { scaleResolutionDownBy: 1, maxBitrate: 600_000, scalabilityMode: 'L1T3' },
    ])
  })
})
