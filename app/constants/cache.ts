/**
 * Cache time-to-live values in milliseconds.
 * Used for staleness checks on persisted data.
 */
export const CACHE_TTL = {
  /** Level configuration (wealth, charm, room levels) */
  LEVEL_CONFIG: 24 * 60 * 60 * 1000,

  GIFT_CATALOG: 24 * 60 * 60 * 1000,

  BADGE_CATALOG: 24 * 60 * 60 * 1000,

  /** Countries data (static, rarely changes) */
  COUNTRIES: 7 * 24 * 60 * 60 * 1000,

  GIFT_ASSETS: 30 * 24 * 60 * 60 * 1000,

  /**
   * Home rooms page-1 payload. Under this age the mount-time
   * silent refresh is skipped — participant counts this fresh aren't worth a
   * second hit on the app's most-hit endpoint (60 req/min shared budget).
   */
  HOME_ROOMS_PAYLOAD: 15 * 1000,

  /**
   * Event-banner payload. Returning to home reuses
   * the cached banners so the strip never repaints from empty; a payload older
   * than this is refreshed silently on mount. Matches the BFF edge cache
   * (`server/api/banners.get.ts`, 300 s) — refreshing sooner would just hit
   * the same edge copy.
   */
  EVENT_BANNERS: 5 * 60 * 1000,
} as const

/**
 * @param lastFetchedAt - Timestamp of last fetch
 * @param ttl - Time-to-live in milliseconds
 * @returns true if data is stale and should be refreshed
 */
export function isStale(lastFetchedAt: number | null, ttl: number): boolean {
  if (!lastFetchedAt) return true
  return Date.now() - lastFetchedAt > ttl
}
