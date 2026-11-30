import { LUCKY_DRAW_STORAGE_PREFIX } from '~/constants/lucky'
import { createLogger } from '~/utils/logger'

export interface OddsTier {
  name: string
  multiplier: number
  probability: number
}

export function useLuckyOdds() {
  const log = createLogger('[LuckyOdds]')

  /** Returns [] on failure (non-blocking). */
  async function fetchOdds(): Promise<OddsTier[]> {
    // Defer useApi to avoid instantiation side effects in tests
    const { api } = useApi()
    try {
      const response = await api<{ data: { tiers: OddsTier[] } }>('/lucky-draws/odds')
      return response.data?.tiers ?? []
    } catch (err) {
      log.warn('Failed to fetch lucky draw odds', err)
      return []
    }
  }

  /**
   * Persisted once-per-user-ever (keyed by user ID), across sessions/restarts.
   */
  function hasAcknowledged(userId: number): boolean {
    if (typeof localStorage === 'undefined') return false
    const key = `${LUCKY_DRAW_STORAGE_PREFIX}${userId}`
    return localStorage.getItem(key) === '1'
  }

  function markAcknowledged(userId: number): void {
    if (typeof localStorage === 'undefined') return
    const key = `${LUCKY_DRAW_STORAGE_PREFIX}${userId}`
    localStorage.setItem(key, '1')
  }

  return { fetchOdds, hasAcknowledged, markAcknowledged }
}
