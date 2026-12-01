import type { MinimalUser } from '~/types/user/bootstrap'

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all_time'

export interface LeaderboardEntry {
  rank: number
  user_id: number
  user: MinimalUser | null
  total_value: string
  gift_count: number
}

/**
 * Full API response for gift leaderboard.
 * GET /api/v1/rooms/{room}/gift-leaderboard
 */
export interface GiftLeaderboardResponse {
  success: boolean
  message: string
  data: {
    period: LeaderboardPeriod
    room_id: number
    leaderboard: LeaderboardEntry[]
    period_total_xp: string
  }
}
