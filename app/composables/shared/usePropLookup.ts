import type { BootstrapProp, FrameDisplayConfig } from '~/types/user/bootstrap'
import { DEFAULT_FRAME_DISPLAY } from '~/constants/frame'
import { createLogger } from '~/utils/logger'

const log = createLogger('[PropLookup]')

/** Track in-flight failsafe fetches to avoid duplicate requests. */
const pendingFetches = new Set<number>()

/**
 * Frame props already re-fetched because their cached entry predates the
 * `frame` field. Attempted at most once per prop per session, so a backend
 * that genuinely omits the field can't turn this into a request loop.
 */
const staleFrameRefreshes = new Set<number>()

export function usePropLookup() {
  const mallStore = useMallStore()
  const { api } = useApi()

  /**
   * Returns the full BootstrapProp or null if not found (yet).
   * Triggers a background failsafe fetch on cache-miss.
   */
  function resolveProp(propId: number | null | undefined): BootstrapProp | null {
    if (propId == null) return null

    const cached = mallStore.propIndex[propId]
    if (cached) return cached

    triggerFailsafeFetch(propId)
    return null
  }

  function resolvePropAsset(propId: number | null | undefined): string | null {
    return resolveProp(propId)?.asset_url ?? null
  }

  function resolvePropThumbnail(propId: number | null | undefined): string | null {
    return resolveProp(propId)?.thumbnail_url ?? null
  }

  function resolvePropName(propId: number | null | undefined): string | null {
    return resolveProp(propId)?.name ?? null
  }

  /**
   * Single source of truth for `UserAvatar` — every surface passes a prop ID
   * and gets the authored scale/padding/offsets, instead of each call site
   * remembering to thread a separate name string through.
   *
   * Returns null while the prop is still missing from the index (a background
   * fetch is already in flight), so the caller renders a bare avatar rather
   * than a frame positioned with guessed numbers.
   */
  function resolveFrameConfig(
    propId: number | null | undefined,
  ): { assetUrl: string, display: FrameDisplayConfig } | null {
    const prop = resolveProp(propId)
    if (!prop?.asset_url) return null

    refreshStaleFrameEntry(propId, prop)

    return {
      assetUrl: prop.asset_url,
      display: { ...DEFAULT_FRAME_DISPLAY, ...(prop.frame ?? {}) },
    }
  }

  /**
   * Self-heal a frame prop cached before `frame` shipped.
   *
   * `propIndex` is persisted to localStorage and bootstrap only re-fetches
   * after a 50-minute staleness window, so a returning user would otherwise
   * render every frame at default geometry — and show no SVGA text — for the
   * rest of that window. The backend always emits `frame` for frame props
   * (null only for other types), so `undefined` reliably means "old shape".
   *
   * Deliberately fire-and-forget: the caller still gets the frame at default
   * geometry this tick, and the refreshed entry snaps it into place.
   */
  function refreshStaleFrameEntry(propId: number | null | undefined, prop: BootstrapProp): void {
    if (propId == null) return
    if (prop.type !== 'frame' || prop.frame !== undefined) return
    if (staleFrameRefreshes.has(propId)) return

    staleFrameRefreshes.add(propId)
    void triggerFailsafeFetch(propId)
  }

  /**
   * Use in async contexts where the animation must not be silently skipped.
   */
  async function resolvePropAsync(propId: number | null | undefined): Promise<BootstrapProp | null> {
    if (propId == null) return null
    const cached = mallStore.propIndex[propId]
    if (cached) return cached
    await triggerFailsafeFetch(propId)
    return mallStore.propIndex[propId] ?? null
  }

  async function triggerFailsafeFetch(propId: number): Promise<void> {
    if (pendingFetches.has(propId)) return
    pendingFetches.add(propId)

    try {
      const response = await api<{ data: { prop: BootstrapProp } }>(`/props/${propId}`)
      if (response?.data?.prop) {
        mallStore.addToPropIndex(response.data.prop)
      }
    } catch (e) {
      log.warn('Failed to fetch prop from API', e)
    } finally {
      pendingFetches.delete(propId)
    }
  }

  return {
    resolveProp,
    resolvePropAsync,
    resolvePropAsset,
    resolvePropThumbnail,
    resolvePropName,
    resolveFrameConfig,
  }
}
