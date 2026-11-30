import type { Agency, AgencyMember } from '~/types/agency/agency'

export interface PaginatedState<T> {
  items: T[]
  loading: boolean
  error: string | null
  hasMore: boolean
  cursor: string | null
}

export interface UserAgencyState {
  agency: Agency | null
  membership: AgencyMember | null
  isOwner: boolean
  loading: boolean
  error: string | null
}

export interface CurrentAgencyState {
  agency: Agency | null
  members: AgencyMember[]
  loading: boolean
  membersLoading: boolean
  membersCursor: string | null
  membersHasMore: boolean
  error: string | null
}
