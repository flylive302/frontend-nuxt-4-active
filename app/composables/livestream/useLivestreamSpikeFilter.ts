import { ref, shallowRef } from 'vue'
import type {
  SpikeFilterRenderer,
  SpikeFilterRendererFactory,
  SpikeFilterSpeedResult,
  SpikeFilterState,
  SpikeFilterTarget,
} from '../../types/livestream-spike'
import { createWebGlBeautyRenderer, spikeFilterUnsupportedReason } from './spikeBeautyRenderer'
import { collectFrameTimes, judgeFilterSpeed, SPIKE_FILTER_CHECK_MS } from './spikeFilterSpeed'

export interface SpikeFilterOptions {
  createRenderer?: SpikeFilterRendererFactory
  unsupportedReason?: () => string | null
  waitFrame?: () => Promise<unknown>
  now?: () => number
}

const FPS_TICK_MS = 1000

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function useLivestreamSpikeFilter(options: SpikeFilterOptions = {}) {
  const createRenderer = options.createRenderer ?? createWebGlBeautyRenderer
  const unsupportedReason = options.unsupportedReason ?? spikeFilterUnsupportedReason
  const waitFrame = options.waitFrame ?? (() => new Promise<unknown>((resolve) => requestAnimationFrame(resolve)))
  const now = options.now ?? (() => performance.now())

  const state = ref<SpikeFilterState>('off')
  const speedCheck = ref<SpikeFilterSpeedResult | null>(null)
  const filterFps = ref<number | null>(null)
  const filterLoop = ref<SpikeFilterRenderer['loop'] | null>(null)
  const filterError = ref<string | null>(null)
  const outputStream = shallowRef<MediaStream | null>(null)

  let generation = 0
  let renderer: SpikeFilterRenderer | null = null
  let target: SpikeFilterTarget | null = null
  let timer: ReturnType<typeof setInterval> | null = null

  function stopTimer() {
    if (timer !== null) clearInterval(timer)
    timer = null
  }

  function disposeRenderer() {
    renderer?.dispose()
    renderer = null
  }

  function startFpsTimer(active: SpikeFilterRenderer) {
    let lastFrames = active.framesDrawn()
    let lastAt = now()
    timer = setInterval(() => {
      const at = now()
      const frames = active.framesDrawn()
      const seconds = (at - lastAt) / 1000
      if (seconds > 0) filterFps.value = Math.round(((frames - lastFrames) / seconds) * 10) / 10
      lastFrames = frames
      lastAt = at
      filterLoop.value = active.loop
    }, FPS_TICK_MS)
  }

  async function enable(next: SpikeFilterTarget): Promise<void> {
    // GATE
    if (state.value !== 'off') return
    const unsupported = unsupportedReason()
    if (unsupported) {
      filterError.value = unsupported
      return
    }

    // EXECUTE
    state.value = 'checking'
    filterError.value = null
    speedCheck.value = null
    const gen = ++generation
    try {
      const created = await createRenderer(next.cameraTrack)
      if (gen !== generation) {
        // stop() ran during the await and could not see this renderer yet.
        created.dispose()
        return
      }
      renderer = created
      const times = await collectFrameTimes(() => created.measureFrame(), SPIKE_FILTER_CHECK_MS, waitFrame, now)
      if (gen !== generation) return
      const result = judgeFilterSpeed(times, created.width, created.height)
      speedCheck.value = result
      if (!result.pass) {
        disposeRenderer()
        state.value = 'off'
        return
      }
      created.start()
      await next.replaceTrack(created.outputTrack)
      if (gen !== generation) return
      target = next
      outputStream.value = new MediaStream([created.outputTrack])
      filterLoop.value = created.loop
      state.value = 'on'

      // REACT
      startFpsTimer(created)
    } catch (err) {
      if (gen !== generation) return
      disposeRenderer()
      state.value = 'off'
      filterError.value = errorMessage(err)
    }
  }

  async function disable(): Promise<void> {
    // GATE
    if (state.value !== 'on' || !target || !renderer) return

    // EXECUTE
    try {
      await target.replaceTrack(target.cameraTrack)
    } catch (err) {
      // The producer still sends the filtered track; disposing now would send a dead one.
      filterError.value = errorMessage(err)
      return
    }
    if (state.value !== 'on') return
    disposeRenderer()
    stopTimer()
    target = null
    state.value = 'off'
    outputStream.value = null
    filterFps.value = null
    filterLoop.value = null
  }

  function stop(): void {
    generation++
    stopTimer()
    disposeRenderer()
    target = null
    state.value = 'off'
    speedCheck.value = null
    filterFps.value = null
    filterLoop.value = null
    filterError.value = null
    outputStream.value = null
  }

  return { state, speedCheck, filterFps, filterLoop, filterError, outputStream, enable, disable, stop }
}
