// Member Income Types (for Agency Owners)
// Lightweight current-tier view per member (no full ladder).

export interface MemberCurrentRun {
  run_id: number
  accumulated_xp: number
  current_tier: number
  band_floor: number | null
  band_ceiling: number | null
  progress_percentage: number | null
  ends_at: string
}

export interface MemberIncome {
  user_id: number
  name: string
  avatar_url: string | null
  joined_at: string
  current_run: MemberCurrentRun | null
  total_diamonds_earned: number
}

export interface MembersIncomeResponse {
  agency_id: number
  agency_name: string
  members: MemberIncome[]
}

export interface MemberIncomePagination {
  per_page: number
  next_cursor: string | null
  prev_cursor: string | null
  has_more: boolean
}
