import type { SpikeFilterSpeedResult } from '../../types/livestream-spike'

export const SPIKE_FILTER_MIN_FPS = 24
export const SPIKE_FILTER_CHECK_MS = 2000
export const SPIKE_FILTER_MIN_SAMPLES = 20

export function judgeFilterSpeed(
  frameTimesMs: readonly number[],
  width: number,
  height: number,
): SpikeFilterSpeedResult {
  const kept = frameTimesMs.filter((t) => Number.isFinite(t) && t > 0).sort((a, b) => a - b)
  const samples = kept.length

  if (samples < SPIKE_FILTER_MIN_SAMPLES) {
    return {
      pass: false,
      fps: null,
      samples,
      width,
      height,
      reason: `only ${samples} frames measured (need ${SPIKE_FILTER_MIN_SAMPLES}) — filter stays off`,
    }
  }

  const p90 = kept[Math.ceil(0.9 * samples) - 1]!
  const fps = Math.round((1000 / p90) * 10) / 10
  const pass = fps >= SPIKE_FILTER_MIN_FPS
  const reason = pass
    ? `${fps} fps ≥ ${SPIKE_FILTER_MIN_FPS} at ${width}×${height} — pass`
    : `${fps} fps < ${SPIKE_FILTER_MIN_FPS} at ${width}×${height} — too slow, filter stays off`
  return { pass, fps, samples, width, height, reason }
}

export async function collectFrameTimes(
  measure: () => number,
  durationMs: number,
  waitFrame: () => Promise<unknown>,
  now: () => number,
): Promise<number[]> {
  const times: number[] = []
  const start = now()
  while (now() - start < durationMs) {
    await waitFrame()
    times.push(measure())
  }
  return times
}
