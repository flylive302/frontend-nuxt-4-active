import { describe, it, expect } from 'vitest'
import {
  collectFrameTimes,
  judgeFilterSpeed,
} from '../../../app/composables/livestream/spikeFilterSpeed'

// 27 fast frames + 3 slow ones: nearest-rank p90 of 30 is index 26, so it is the last fast value.
function samplesWithP90(p90: number): number[] {
  return [...Array(27).fill(p90), 100, 100, 100]
}

describe('judgeFilterSpeed', () => {
  it('passes when the p90 frame time holds well over 24 fps', () => {
    expect(judgeFilterSpeed(samplesWithP90(25), 540, 960)).toEqual({
      pass: true,
      fps: 40,
      samples: 30,
      width: 540,
      height: 960,
      reason: '40 fps ≥ 24 at 540×960 — pass',
    })
  })

  it('fails when the p90 frame time is too slow', () => {
    const result = judgeFilterSpeed(samplesWithP90(50), 540, 960)
    expect(result.pass).toBe(false)
    expect(result.fps).toBe(20)
    expect(result.reason).toBe('20 fps < 24 at 540×960 — too slow, filter stays off')
  })

  it('treats exactly 24 fps as a pass', () => {
    // 1000 / 41.6667 = 24.00 -> 24
    const result = judgeFilterSpeed(samplesWithP90(41.6667), 360, 640)
    expect(result.fps).toBe(24)
    expect(result.pass).toBe(true)
  })

  it('refuses to judge with too few samples', () => {
    expect(judgeFilterSpeed(Array(19).fill(10), 540, 960)).toEqual({
      pass: false,
      fps: null,
      samples: 19,
      width: 540,
      height: 960,
      reason: 'only 19 frames measured (need 20) — filter stays off',
    })
  })

  it('drops non-finite, zero and negative samples', () => {
    const dirty = [...Array(20).fill(10), NaN, Infinity, 0, -5]
    const result = judgeFilterSpeed(dirty, 540, 960)
    expect(result.samples).toBe(20)
    expect(result.fps).toBe(100)
    expect(result.pass).toBe(true)
  })

  it('counts only kept samples against the minimum', () => {
    const result = judgeFilterSpeed([...Array(19).fill(10), NaN, 0], 540, 960)
    expect(result.samples).toBe(19)
    expect(result.fps).toBeNull()
  })
})

describe('collectFrameTimes', () => {
  it('measures once per frame until the duration has passed', async () => {
    let clock = 0
    let measured = 0
    const times = await collectFrameTimes(
      () => {
        measured += 1
        return measured
      },
      100,
      async () => {
        clock += 25
      },
      () => clock,
    )
    expect(times).toEqual([1, 2, 3, 4])
  })

  it('returns nothing when the duration is already over', async () => {
    const times = await collectFrameTimes(() => 1, 0, async () => {}, () => 5)
    expect(times).toEqual([])
  })
})
