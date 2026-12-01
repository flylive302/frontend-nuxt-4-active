// Mirrors app/components/mall/MyPropCard.vue's expiry display conventions.
// status/daysRemaining are STATIC snapshots from the fetch — no live countdown.

import type { BadgeStatus } from '~/types/progression/badge'
import { BADGE_EXPIRY_WARNING_DAYS } from '~/constants/badges'

/**
 * - status === null (locked / never owned) → '' (no label)
 * - daysRemaining === null (permanent, still active) → '' (no timer label)
 */
export function formatBadgeExpiryLabel(status: BadgeStatus | null, daysRemaining: number | null): string {
  if (status === null) return ''
  if (status === 'expired') return 'Expired'
  if (daysRemaining === null) return ''
  if (daysRemaining <= 0) return 'Expires today'
  if (daysRemaining === 1) return '1 day left'
  return `${daysRemaining} days left`
}

export function badgeExpiryColorClass(status: BadgeStatus | null, daysRemaining: number | null): string {
  if (status === 'expired') return 'text-error'
  if (daysRemaining !== null && daysRemaining <= BADGE_EXPIRY_WARNING_DAYS) return 'text-warning'
  return 'text-muted'
}
