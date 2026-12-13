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
      captureFps: null,
      layers: [
        {
          direction: 'send', rid: null, kbps: 1200, fps: 30, width: 540, height: 960, qualityLimitationReason: 'none',
          active: null, reportedFps: null, implementation: null,
        },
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
      captureFps: null,
      layers: [
        {
          direction: 'send', rid: null, kbps: null, fps: null, width: 360, height: 640, qualityLimitationReason: null,
          active: null, reportedFps: null, implementation: null,
        },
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
      {
        direction: 'recv', rid: null, kbps: 800, fps: 24, width: null, height: null, qualityLimitationReason: null,
        active: null, reportedFps: null, implementation: null,
      },
    ])
  })

  it('ignores audio rows', () => {
    const audio: SpikeRawStat = { id: 'OT01A', type: 'outbound-rtp', kind: 'audio', timestamp: 1000, bytesSent: 4000 }

    expect(reduceSpikeVideoStats([], [audio])).toEqual({ codec: null, encodeFps: null, decodeFps: null, captureFps: null, layers: [] })
  })
})

// Field-for-field the shape Chrome (Android WebView 158) reports for a 3-layer VP8 simulcast sender
// from RTCRtpSender.getStats(): one outbound-rtp row per rid, ids keyed by SSRC, plus the camera's media-source row.
// mediasoup lists encodings lowest first, so r0 is the quarter-size layer.
const T0 = 1_765_612_800_123.456
const T1 = T0 + 1000

function chromeLayer(
  rid: 'r0' | 'r1' | 'r2',
  timestamp: number,
  fields: Partial<SpikeRawStat> & { ssrc: number; framesEncoded: number; bytesSent: number },
): SpikeRawStat & Record<string, unknown> {
  const size = { r0: [135, 240], r1: [270, 480], r2: [540, 960] }[rid]
  return {
    id: `OT01V${fields.ssrc}`, type: 'outbound-rtp', timestamp, kind: 'video', mid: '1', rid,
    transportId: 'T01', codecId: 'COT01_96', mediaSourceId: 'SV2', packetsSent: 0, framesSent: fields.framesEncoded,
    keyFramesEncoded: 1, totalEncodeTime: 0, frameWidth: size[0], frameHeight: size[1], scalabilityMode: 'L1T3',
    encoderImplementation: 'SimulcastEncoderAdapter (libvpx, libvpx, libvpx)', powerEfficientEncoder: false,
    qualityLimitationReason: 'none', active: true, ...fields,
  }
}

function chromeSource(timestamp: number, frames: number): SpikeRawStat & Record<string, unknown> {
  return {
    id: 'SV2', type: 'media-source', timestamp, kind: 'video', trackIdentifier: 'cam', width: 540, height: 960,
    frames, framesPerSecond: 30,
  }
}

describe('reduceSpikeVideoStats on a recorded-shape 3-layer simulcast sample', () => {
  it('computes each layer from its own framesEncoded, and encodeFps as the fastest layer', () => {
    const prev = [
      VP8, chromeSource(T0, 9000),
      chromeLayer('r2', T0, { ssrc: 3333, framesEncoded: 8000, bytesSent: 4_000_000, framesPerSecond: 29 }),
      chromeLayer('r0', T0, { ssrc: 1111, framesEncoded: 8100, bytesSent: 300_000, framesPerSecond: 30 }),
      chromeLayer('r1', T0, { ssrc: 2222, framesEncoded: 8050, bytesSent: 1_000_000, framesPerSecond: 30 }),
    ]
    const curr = [
      VP8, chromeSource(T1, 9030),
      chromeLayer('r2', T1, { ssrc: 3333, framesEncoded: 8029, bytesSent: 4_150_000, framesPerSecond: 29 }),
      chromeLayer('r0', T1, { ssrc: 1111, framesEncoded: 8130, bytesSent: 312_500, framesPerSecond: 30 }),
      chromeLayer('r1', T1, { ssrc: 2222, framesEncoded: 8080, bytesSent: 1_037_500, framesPerSecond: 30 }),
    ]

    const snapshot = reduceSpikeVideoStats(prev, curr)

    expect(snapshot.layers.map((l) => [l.rid, l.fps, l.kbps, l.width, l.height, l.active, l.reportedFps])).toEqual([
      ['r0', 30, 100, 135, 240, true, 30],
      ['r1', 30, 300, 270, 480, true, 30],
      ['r2', 29, 1200, 540, 960, true, 29],
    ])
    expect(snapshot.encodeFps).toBe(30)
    expect(snapshot.captureFps).toBe(30)
    expect(snapshot.codec).toBe('video/VP8')
    expect(snapshot.layers[0]?.implementation).toBe('SimulcastEncoderAdapter (libvpx, libvpx, libvpx)')
  })

  it('reports the ticket-01 figure as the encoder really ran: camera at 30, every layer at 2–4 fps', () => {
    const prev = [
      VP8, chromeSource(T0, 600),
      chromeLayer('r0', T0, { ssrc: 1111, framesEncoded: 100, bytesSent: 50_000 }),
      chromeLayer('r1', T0, { ssrc: 2222, framesEncoded: 100, bytesSent: 90_000 }),
      chromeLayer('r2', T0, { ssrc: 3333, framesEncoded: 90, bytesSent: 200_000 }),
    ]
    const curr = [
      VP8, chromeSource(T1, 630),
      chromeLayer('r0', T1, { ssrc: 1111, framesEncoded: 104, bytesSent: 52_000 }),
      chromeLayer('r1', T1, { ssrc: 2222, framesEncoded: 103, bytesSent: 93_000 }),
      chromeLayer('r2', T1, { ssrc: 3333, framesEncoded: 92, bytesSent: 205_000 }),
    ]

    const snapshot = reduceSpikeVideoStats(prev, curr)

    expect(snapshot.layers.map((l) => l.fps)).toEqual([4, 3, 2])
    expect(snapshot.encodeFps).toBe(4)
    expect(snapshot.captureFps).toBe(30)
  })

  it('shows a paused layer as inactive at 0 fps', () => {
    const prev = [
      chromeLayer('r0', T0, { ssrc: 1111, framesEncoded: 500, bytesSent: 10_000 }),
      chromeLayer('r1', T0, { ssrc: 2222, framesEncoded: 500, bytesSent: 20_000 }),
      chromeLayer('r2', T0, { ssrc: 3333, framesEncoded: 400, bytesSent: 30_000, active: false }),
    ]
    const curr = [
      chromeLayer('r0', T1, { ssrc: 1111, framesEncoded: 530, bytesSent: 22_500 }),
      chromeLayer('r1', T1, { ssrc: 2222, framesEncoded: 530, bytesSent: 57_500 }),
      chromeLayer('r2', T1, { ssrc: 3333, framesEncoded: 400, bytesSent: 30_000, active: false }),
    ]

    const r2 = reduceSpikeVideoStats(prev, curr).layers[2]

    expect(r2).toMatchObject({ rid: 'r2', active: false, fps: 0, kbps: 0 })
  })

  it('falls back to the reported capture rate when media-source has no frame counter', () => {
    const source: SpikeRawStat = { id: 'SV2', type: 'media-source', kind: 'video', timestamp: T1, framesPerSecond: 24 }

    expect(reduceSpikeVideoStats([], [source]).captureFps).toBe(24)
  })
})
