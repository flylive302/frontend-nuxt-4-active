// Unified cache for gift animation assets (videos as Blob URLs, SVGA parsed data).
// Uses a 3-tier cache strategy:
// - L1: Memory (fastest, lost on reload)
// - L2: Cache Storage (persistent, survives reloads)
// - L3: Network (fallback, downloads fresh)

import * as cacheStorage from '~/services/cacheStorage'
import * as assetIndex from '~/services/assetIndex'
import { createLogger } from '~/utils/logger'
import { resolveVideoUrl } from '~/utils/platform'
import { normalizeAssetUrl } from '~/utils/asset-url'
import { VIDEO_CACHE_MAX_ENTRIES } from '~/constants/gift'

const log = createLogger('[GiftAssetCache]')

// Module-level Singleton Caches

/**
 * Video Blob URL cache: animation_url -> Blob URL.
 * LRU-bounded: Map insertion order is recency (touched on every hit);
 * the oldest entry is evicted and its blob URL revoked once the cap is hit.
 * The currently playing URL was just read, so it is never the eviction victim.
 */
const videoCache = new Map<string, string>()

function videoCacheSet(url: string, blobUrl: string): void {
  videoCache.delete(url)
  videoCache.set(url, blobUrl)
  while (videoCache.size > VIDEO_CACHE_MAX_ENTRIES) {
    const [oldestUrl, oldestBlobUrl] = videoCache.entries().next().value!
    videoCache.delete(oldestUrl)
    URL.revokeObjectURL(oldestBlobUrl)
  }
}

/** Read a blob URL, refreshing its recency. */
function videoCacheGet(url: string): string | undefined {
  const blobUrl = videoCache.get(url)
  if (blobUrl !== undefined) {
    videoCache.delete(url)
    videoCache.set(url, blobUrl)
  }
  return blobUrl
}

/** Video loading promises to prevent duplicate fetches */
const videoPending = new Map<string, Promise<string>>()

const preloadedGiftIds = new Set<number>()

export interface SvgaPlugin {
  fetchAnimation?: (name: string) => Promise<unknown>
}

export async function preloadVideo(rawUrl: string): Promise<string> {
  // Resolve platform-specific URL (e.g., .webm → .mov on iOS)
  const url = resolveVideoUrl(rawUrl)

  const hot = videoCacheGet(url)
  if (hot !== undefined) {
    return hot
  }

  if (videoPending.has(url)) {
    return videoPending.get(url)!
  }

  const loadPromise = (async () => {
    try {
      const cachedUrl = await cacheStorage.getAsset(url)
      if (cachedUrl) {
        videoCacheSet(url, cachedUrl)
        await assetIndex.updateLastAccessed(url)
        return cachedUrl
      }

      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)

      const blob = await response.blob()

      await cacheStorage.putAsset(url, blob)

      const blobUrl = URL.createObjectURL(blob)
      videoCacheSet(url, blobUrl)

      return blobUrl
    } finally {
      videoPending.delete(url)
    }
  })()

  videoPending.set(url, loadPromise)
  return loadPromise
}

/**
 * The SVGA plugin reference must be passed in by the caller
 * (services must not import from Vue/Nuxt runtime).
 *
 * @returns `true` only when the plugin parsed + cached the VideoEntity
 *   (the asset is genuinely play-ready). `false` when we could only warm the
 *   HTTP cache (no plugin) or the plugin failed — first play will still be cold.
 */
export async function preloadSvga(name: string, svgaPlugin?: SvgaPlugin): Promise<boolean> {
  if (svgaPlugin?.fetchAnimation) {
    try {
      await svgaPlugin.fetchAnimation(name)
      return true
    } catch (error) {
      log.warn('Failed to preload SVGA via plugin', error)
      return false
    }
  }
  // Fallback if plugin not available — bytes only, parse cache stays cold
  try {
    await fetch(name)
  } catch (error) {
    log.warn('Failed to preload SVGA via fetch', error)
  }
  return false
}

/**
 * Preload a VAP asset: the MP4 (persisted via preloadVideo's L1/L2 cache)
 * plus a fire-and-forget warm of the tiny sidecar JSON config.
 */
export async function preloadVap(rawMp4Url: string): Promise<void> {
  const base = rawMp4Url.endsWith('.mp4') ? rawMp4Url.slice(0, -4) : rawMp4Url
  try {
    await preloadVideo(`${base}.mp4`)
  } catch (error) {
    log.warn('Failed to preload VAP video', error)
  }
  // Config is <1% of the cost — just warm the browser HTTP cache, don't block.
  fetch(`${base}.json`).catch(() => {})
}

/**
 * Marks the gift in `preloadedGiftIds` (the synchronous "ready" fast path used
 * by `isGiftAssetCached`) only when the playable asset was actually warmed.
 * For SVGA that means the plugin parse cache — pass `svgaPlugin`
 * (`useNuxtApp().$svga`) or the gift is never reported ready.
 */
export async function preloadGift(
  gift: { id: number; asset_type: string; animation_url: string | null },
  svgaPlugin?: SvgaPlugin,
): Promise<void> {
  if (!gift.animation_url) return
  if (preloadedGiftIds.has(gift.id)) return

  try {
    let warmed = true
    if (gift.asset_type === 'video') {
      await preloadVideo(gift.animation_url)
    } else if (gift.asset_type === 'svga') {
      warmed = await preloadSvga(gift.animation_url, svgaPlugin)
    } else if (gift.asset_type === 'vap') {
      await preloadVap(gift.animation_url)
    }
    if (warmed) preloadedGiftIds.add(gift.id)
  } catch (error) {
    log.warn('Failed to preload gift asset', error)
  }
}

export async function getCachedVideoUrl(url: string): Promise<string> {
  const hot = videoCacheGet(url)
  if (hot !== undefined) {
    return hot
  }

  const cachedUrl = await cacheStorage.getAsset(url)
  if (cachedUrl) {
    videoCacheSet(url, cachedUrl)
    return cachedUrl
  }

  // Fallback: return original URL (will fetch from network)
  return url
}

export function getCachedVideoUrlSync(url: string): string {
  return videoCacheGet(url) ?? url
}

/**
 * Revoke every cached blob URL and empty the L1 cache (e.g. on room leave).
 * L2 Cache Storage persists, so subsequent plays re-mint cheaply from disk.
 */
export function clearVideoCache(): void {
  for (const blobUrl of videoCache.values()) {
    URL.revokeObjectURL(blobUrl)
  }
  videoCache.clear()
}

export function isVideoCached(url: string): boolean {
  return videoCache.has(url)
}

export function isGiftPreloaded(giftId: number): boolean {
  return preloadedGiftIds.has(giftId)
}

/**
 * Get cache stats for debugging.
 */
export function getCacheStats(): { videoCount: number; pendingCount: number; preloadedGiftCount: number } {
  return {
    videoCount: videoCache.size,
    pendingCount: videoPending.size,
    preloadedGiftCount: preloadedGiftIds.size,
  }
}

/**
 * - Fast path: preloadedGiftIds (current session, covers all animation types including svga)
 * - image: always ready — <img> loads natively, no preloading required
 * - svga/video/vap: checks L1 memory cache then cacheStorage (flylive-assets-v1);
 *   svga persists there via the svgaAssetCache read-through
 */
export async function isGiftAssetCached(
  gift: { id?: number; asset_type: string; animation_url: string | null; thumbnail_url: string },
): Promise<boolean> {
  if (gift.id !== undefined && preloadedGiftIds.has(gift.id)) return true

  if (gift.asset_type === 'image') {
    // Images load natively via <img> (browser HTTP cache) — no preloading required.
    return true
  }

  if (!gift.animation_url) return false

  if (gift.asset_type === 'svga') {
    return cacheStorage.hasAsset(normalizeAssetUrl(gift.animation_url))
  }

  const url = resolveVideoUrl(gift.animation_url)

  // L1: memory cache (synchronous — avoids async Cache Storage round-trip)
  if (videoCache.has(url)) return true

  return cacheStorage.hasAsset(url)
}
