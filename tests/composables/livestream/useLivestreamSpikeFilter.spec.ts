import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useLivestreamSpikeFilter } from '../../../app/composables/livestream/useLivestreamSpikeFilter'
import type { SpikeFilterRenderer, SpikeFilterTarget } from '../../../app/types/livestream-spike'

class FakeMediaStream {
  constructor(public tracks: unknown[]) {}
}

const CAMERA = { id: 'camera' } as unknown as MediaStreamTrack
const OUTPUT = { id: 'output' } as unknown as MediaStreamTrack

interface Rig {
  log: string[]
  clock: { t: number }
  createRenderer: ReturnType<typeof vi.fn>
  renderer: SpikeFilterRenderer
  target: SpikeFilterTarget
  replaceTrack: ReturnType<typeof vi.fn>
  options: Parameters<typeof useLivestreamSpikeFilter>[0]
}

function makeRig(opts: { frameMs?: number; unsupported?: string | null } = {}): Rig {
  const log: string[] = []
  const clock = { t: 0 }
  const frameMs = opts.frameMs ?? 10
  const renderer: SpikeFilterRenderer = {
    outputTrack: OUTPUT,
    width: 540,
    height: 960,
    loop: 'video-frame',
    measureFrame: () => {
      log.push('measure')
      clock.t += 25
      return frameMs
    },
    start: () => log.push('start'),
    framesDrawn: () => 0,
    dispose: vi.fn(() => log.push('dispose')),
  }
  const createRenderer = vi.fn(async () => {
    log.push('createRenderer')
    return renderer
  })
  const replaceTrack = vi.fn(async (track: MediaStreamTrack) => {
    log.push(`replaceTrack(${(track as unknown as { id: string }).id})`)
  })
  return {
    log,
    clock,
    createRenderer,
    renderer,
    replaceTrack,
    target: { cameraTrack: CAMERA, replaceTrack },
    options: {
      createRenderer,
      unsupportedReason: () => opts.unsupported ?? null,
      waitFrame: () => Promise.resolve(),
      now: () => clock.t,
    },
  }
}

describe('useLivestreamSpikeFilter', () => {
  beforeEach(() => {
    vi.stubGlobal('MediaStream', FakeMediaStream)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('on pass: measures, starts, then swaps to the filtered track', async () => {
    const rig = makeRig()
    const filter = useLivestreamSpikeFilter(rig.options)

    await filter.enable(rig.target)

    expect(rig.log[0]).toBe('createRenderer')
    expect(rig.log.slice(-2)).toEqual(['start', 'replaceTrack(output)'])
    expect(rig.log.filter((e) => e === 'measure').length).toBe(80)
    expect(filter.state.value).toBe('on')
    expect(filter.speedCheck.value?.pass).toBe(true)
    expect((filter.outputStream.value as unknown as FakeMediaStream).tracks).toEqual([OUTPUT])
    expect(filter.filterLoop.value).toBe('video-frame')
    filter.stop()
  })

  it('on fail: never swaps, disposes, stays off', async () => {
    const rig = makeRig({ frameMs: 100 })
    const filter = useLivestreamSpikeFilter(rig.options)

    await filter.enable(rig.target)

    expect(rig.replaceTrack).not.toHaveBeenCalled()
    expect(rig.renderer.dispose).toHaveBeenCalledTimes(1)
    expect(filter.state.value).toBe('off')
    expect(filter.speedCheck.value?.pass).toBe(false)
  })

  it('disable swaps the camera back before disposing', async () => {
    const rig = makeRig()
    const filter = useLivestreamSpikeFilter(rig.options)
    await filter.enable(rig.target)

    await filter.disable()

    expect(rig.log.slice(-2)).toEqual(['replaceTrack(camera)', 'dispose'])
    expect(filter.state.value).toBe('off')
    expect(filter.outputStream.value).toBeNull()
    expect(filter.filterFps.value).toBeNull()
    expect(filter.filterLoop.value).toBeNull()
  })

  it('keeps the filter on when the camera swap throws', async () => {
    const rig = makeRig()
    const filter = useLivestreamSpikeFilter(rig.options)
    await filter.enable(rig.target)
    rig.replaceTrack.mockRejectedValueOnce(new Error('swap failed'))

    await filter.disable()

    expect(filter.state.value).toBe('on')
    expect(rig.renderer.dispose).not.toHaveBeenCalled()
    expect(filter.filterError.value).toBe('swap failed')
    filter.stop()
  })

  it('does nothing but report when the browser is unsupported', async () => {
    const rig = makeRig({ unsupported: 'no WebGL' })
    const filter = useLivestreamSpikeFilter(rig.options)

    await filter.enable(rig.target)

    expect(rig.createRenderer).not.toHaveBeenCalled()
    expect(filter.filterError.value).toBe('no WebGL')
    expect(filter.state.value).toBe('off')
  })

  it('stop() during the speed check disposes and never swaps', async () => {
    const rig = makeRig()
    let stopped = false
    const filter: ReturnType<typeof useLivestreamSpikeFilter> = useLivestreamSpikeFilter({
      ...rig.options,
      waitFrame: async () => {
        if (!stopped) {
          stopped = true
          filter.stop()
        }
      },
    })

    await filter.enable(rig.target)

    expect(rig.renderer.dispose).toHaveBeenCalled()
    expect(rig.replaceTrack).not.toHaveBeenCalled()
    expect(filter.state.value).toBe('off')
  })

  it('disposes and reports when the swap on enable throws', async () => {
    const rig = makeRig()
    rig.replaceTrack.mockRejectedValueOnce(new Error('producer closed'))
    const filter = useLivestreamSpikeFilter(rig.options)

    await filter.enable(rig.target)

    expect(rig.renderer.dispose).toHaveBeenCalledTimes(1)
    expect(filter.state.value).toBe('off')
    expect(filter.filterError.value).toBe('producer closed')
  })

  it('ignores enable while a check is running', async () => {
    const rig = makeRig()
    const filter = useLivestreamSpikeFilter(rig.options)

    const first = filter.enable(rig.target)
    await filter.enable(rig.target)
    await first

    expect(rig.createRenderer).toHaveBeenCalledTimes(1)
    filter.stop()
  })
})
