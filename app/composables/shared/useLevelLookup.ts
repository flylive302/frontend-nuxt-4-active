import { computeLevelStatus } from '~/utils/levels'
import { ASSETS } from '~/constants/assets'

export const DEFAULT_WEALTH_BADGE = ASSETS.DEFAULT_WEALTH_BADGE
export const DEFAULT_CHARM_BADGE = ASSETS.DEFAULT_CHARM_BADGE

export type LevelCategory = 'wealth' | 'charm'

export interface LevelInfo {
  level: number
  name: string
  badge: { image_url: string } | null
}

export function useLevelLookup() {
  const bootstrapStore = useBootstrapStore()

  /**
   * O(n) search but levels array is small (~50 items max).
   */
  function getLevelFromXp(
    xp: string | number | null | undefined,
    category: LevelCategory
  ): LevelInfo {
    if (!bootstrapStore.isReady) return { level: 0, name: 'Unknown', badge: null }

    const sorted = category === 'wealth'
      ? bootstrapStore.sortedWealthLevels
      : bootstrapStore.sortedCharmLevels

    const status = computeLevelStatus(xp, sorted)

    return {
      level: status.current_level,
      name: status.level_name,
      badge: status.image_url ? { image_url: status.image_url } : null,
    }
  }

  function getBadgeFromXp(
    xp: string | number | null | undefined,
    category: LevelCategory,
    fallback?: string
  ): string {
    const defaultFallback = category === 'wealth' ? DEFAULT_WEALTH_BADGE : DEFAULT_CHARM_BADGE
    return getLevelFromXp(xp, category).badge?.image_url ?? fallback ?? defaultFallback
  }

  return {
    getLevelFromXp,
    getBadgeFromXp,
  }
}
