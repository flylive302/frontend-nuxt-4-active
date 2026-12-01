// This store contains STATE and COMPUTED ONLY.
// All actions are in composables: app/composables/agency/

import { defineStore } from 'pinia'
import type {
  Agency,
  AgencyMember,
  AgencyInvitation,
  AgencyJoinRequest,
  AgencyLeaveRequest,
  AgencyListFilters,
} from '~/types/agency/agency'

interface PaginatedState<T> {
  items: T[]
  loading: boolean
  error: string | null
  hasMore: boolean
  cursor: string | null
}

interface UserAgencyState {
  agency: Agency | null
  membership: AgencyMember | null
  isOwner: boolean
  loading: boolean
  error: string | null
}

// Single-item state for the member's own leave request (not paginated —
// a member can only ever have at most one pending request at a time).
interface SingleItemState<T> {
  item: T | null
  loading: boolean
  error: string | null
}

export const useAgencyStore = defineStore('agency', () => {
  const userAgency = ref<UserAgencyState>({
    agency: null,
    membership: null,
    isOwner: false,
    loading: false,
    error: null,
  })

  const agencies = ref<PaginatedState<Agency> & { filters: AgencyListFilters }>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
    filters: { search: '', country: '' },
  })

  const currentAgency = ref<{
    agency: Agency | null
    members: AgencyMember[]
    loading: boolean
    membersLoading: boolean
    membersCursor: string | null
    membersHasMore: boolean
    error: string | null
  }>({
    agency: null,
    members: [],
    loading: false,
    membersLoading: false,
    membersCursor: null,
    membersHasMore: true,
    error: null,
  })

  // Received invitations (for regular users)
  const receivedInvitations = ref<PaginatedState<AgencyInvitation>>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  })

  // Sent invitations (for owners/admins)
  const sentInvitations = ref<PaginatedState<AgencyInvitation>>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  })

  // Incoming join requests (for owners/admins)
  const joinRequests = ref<PaginatedState<AgencyJoinRequest>>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  })

  const myJoinRequests = ref<PaginatedState<AgencyJoinRequest>>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  })

  // User's own (single, at-most-one-pending) leave request.
  const myLeaveRequest = ref<SingleItemState<AgencyLeaveRequest>>({
    item: null,
    loading: false,
    error: null,
  })

  // Incoming leave requests (for owners/admins)
  const leaveRequests = ref<PaginatedState<AgencyLeaveRequest>>({
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  })

  const isAgencyMember = computed(() => userAgency.value.agency !== null)
  const isAgencyOwner = computed(() => userAgency.value.isOwner)
  const isAgencyAdmin = computed(() => 
    userAgency.value.membership?.role === 'admin' || userAgency.value.isOwner
  )
  const canManageMembers = computed(() => isAgencyAdmin.value)
  const canLeaveAgency = computed(() => 
    isAgencyMember.value && !userAgency.value.isOwner
  )
  const pendingJoinRequestCount = computed(() =>
    myJoinRequests.value.items.filter(r => r.status === 'pending').length
  )

  function $reset(): void {
    userAgency.value = {
      agency: null,
      membership: null,
      isOwner: false,
      loading: false,
      error: null,
    }
    agencies.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
      filters: { search: '', country: '' },
    }
    currentAgency.value = {
      agency: null,
      members: [],
      loading: false,
      membersLoading: false,
      membersCursor: null,
      membersHasMore: true,
      error: null,
    }
    receivedInvitations.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
    }
    sentInvitations.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
    }
    joinRequests.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
    }
    myJoinRequests.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
    }
    myLeaveRequest.value = {
      item: null,
      loading: false,
      error: null,
    }
    leaveRequests.value = {
      items: [],
      loading: false,
      error: null,
      hasMore: true,
      cursor: null,
    }
  }

  return {
    userAgency,
    agencies,
    currentAgency,
    receivedInvitations,
    sentInvitations,
    joinRequests,
    myJoinRequests,
    myLeaveRequest,
    leaveRequests,

    isAgencyMember,
    isAgencyOwner,
    isAgencyAdmin,
    canManageMembers,
    canLeaveAgency,
    pendingJoinRequestCount,

    $reset,
  }
})
