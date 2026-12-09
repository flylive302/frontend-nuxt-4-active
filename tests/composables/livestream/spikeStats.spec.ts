import { describe, it, expect } from 'vitest'
import { reduceSpikeVideoStats } from '../../../app/composables/livestream/spikeStats'
import type { SpikeRawStat } from '../../../app/types/livestream-spike'

const VP8: SpikeRawStat = { id: 'COT01_96', type: 'codec', timestamp: 0, mimeType: 'video/VP8' }

function outbound(id: string, timestamp: number, fields: Partial<SpikeRawStat>): SpikeRawStat {
  return { id, type: 'outbound-rtp', kind: 'video', codecId: 'COT01_96', timestamp, ...fields }
}

describe('reduceSpikeVideoStats', () => {
  it('turns one second of a single sent stream into kbps, fps and codec', () => {
    const prev = [VP8, outbound('OT01V', 10_000, { bytesSent: 50_000, framesEncoded: 300 })]
    const curr = [VP8, outbound('OT01V', 11_000, {
      bytesSent: 200_000, framesEncoded: 330, frameWidth: 540, frameHeight: 960, qualityLimitationReason: 'none',
    })]

    expect(reduceSpikeVideoStats(prev, curr)).toEqual({
      codec: 'video/VP8',
      encodeFps: 30,
      decodeFps: null,
      layers: [
        { direction: 'send', rid: null, kbps: 1200, fps: 30, width: 540, height: 960, qualityLimitationReason: 'none' },
      ],
    })
  })

  it('lists simulcast layers by rid, whatever order the report has them in', () => {
    const prev = [
      outbound('b', 0, { rid: 'r2', bytesSent: 0, framesEncoded: 0 }),
      outbound('a', 0, { rid: 'r0', bytesSent: 0, framesEncoded: 0 }),
      outbound('c', 0, { rid: 'r1', bytesSent: 0, framesEncoded: 0 }),
      VP8,
    ]
    const curr = [
      outbound('b', 2000, { rid: 'r2', bytesSent: 250_000, framesEncoded: 50 }),
      outbound('a', 2000, { rid: 'r0', bytesSent: 25_000, framesEncoded: 60 }),
      outbound('c', 2000, { rid: 'r1', bytesSent: 100_000, framesEncoded: 59 }),
      VP8,
    ]

    const snapshot = reduceSpikeVideoStats(prev, curr)

    expect(snapshot.layers.map((l) => [l.rid, l.kbps, l.fps])).toEqual([
      ['r0', 100, 30],
      ['r1', 400, 29.5],
      ['r2', 1000, 25],
    ])
    expect(snapshot.encodeFps).toBe(30)
  })

  it('shows no rate on the first sample, but still the size and codec', () => {
    const curr = [VP8, outbound('OT01V', 5000, { bytesSent: 9000, framesEncoded: 10, frameWidth: 360, frameHeight: 640 })]

    expect(reduceSpikeVideoStats([], curr)).toEqual({
      codec: 'video/VP8',
      encodeFps: null,
      decodeFps: null,
      layers: [
        { direction: 'send', rid: null, kbps: null, fps: null, width: 360, height: 640, qualityLimitationReason: null },
      ],
    })
  })

  it('reads a watched stream from its decoded frames and received bytes', () => {
    const inbound = (timestamp: number, bytesReceived: number, framesDecoded: number): SpikeRawStat => ({
      id: 'IT01V', type: 'inbound-rtp', mediaType: 'video', codecId: 'CIT01_96', timestamp, bytesReceived, framesDecoded,
    })
    const codec: SpikeRawStat = { id: 'CIT01_96', type: 'codec', timestamp: 0, mimeType: 'video/VP8' }

    const snapshot = reduceSpikeVideoStats([codec, inbound(0, 0, 0)], [codec, inbound(500, 50_000, 12)])

    expect(snapshot).toMatchObject({ codec: 'video/VP8', encodeFps: null, decodeFps: 24 })
    expect(snapshot.layers).toEqual([
      { direction: 'recv', rid: null, kbps: 800, fps: 24, width: null, height: null, qualityLimitationReason: null },
    ])
  })

  it('ignores audio rows', () => {
    const audio: SpikeRawStat = { id: 'OT01A', type: 'outbound-rtp', kind: 'audio', timestamp: 1000, bytesSent: 4000 }

    expect(reduceSpikeVideoStats([], [audio])).toEqual({ codec: null, encodeFps: null, decodeFps: null, layers: [] })
  })
})
