import type { UserProfile } from '~/types/user/user-profile'
import { createLogger } from '~/utils/logger'

const log = createLogger('[useFollow]')

interface FollowStatusResponse {
  status: 'success'
  data: {
    is_following: boolean
    is_followed_by: boolean
    followed_at: string | null
  }
}

export interface FollowStatusSeed {
  is_following: boolean
  is_followed_by: boolean
}

export interface UseFollowOptions {
  /**
   * Pre-fetched status for the current `targetUserId` (e.g. `is_following` /
   * `is_followed_by` inlined on a followers/following list row). When present
   * and the composable hasn't loaded state yet, it is used to initialize
   * state and `fetchStatus()` is skipped. Initialize-only: it never
   * overwrites state once loaded (see `applySeed` below).
   */
  initialStatus?: MaybeRefOrGetter<FollowStatusSeed | null>
}

/**
 * @param targetUserId - Reactive getter for the target user's ID
 * @param profileRef - Optional writable ref to the profile for optimistic count updates
 * @param options - Optional seed to avoid the per-user `/follow-status` fetch
 *   when the caller already has the status from a list response
 */
export function useFollow(
  targetUserId: MaybeRefOrGetter<number | null>,
  profileRef?: Ref<UserProfile | null>,
  options?: UseFollowOptions,
) {
  const { api, normalizeError } = useApi()
  const authStore = useAuthStore()
  const toast = useToast()

  const isFollowing = ref(false)
  const isFollowedBy = ref(false)
  const isToggling = ref(false)
  const statusLoaded = ref(false)

  const isSelf = computed(() => {
    const id = toValue(targetUserId)
    return id !== null && authStore.user?.id === id
  })

  const buttonLabel = computed(() => {
    if (isFollowing.value) return 'Following'
    if (isFollowedBy.value) return 'Follow Back'
    return 'Follow'
  })

  const buttonIcon = computed(() => {
    return isFollowing.value ? 'i-lucide-user-check' : 'i-lucide-user-plus'
  })

  async function fetchStatus(): Promise<void> {
    const id = toValue(targetUserId)
    if (!id || isSelf.value) return

    try {
      const response = await api<FollowStatusResponse>(`/users/${id}/follow-status`)
      isFollowing.value = response.data.is_following
      isFollowedBy.value = response.data.is_followed_by
    }
    catch (err) {
      log.warn('Failed to fetch follow status', err)
    }
    finally {
      // Always unblock the button: a transient failure must not hide the
      // page's primary action for the whole visit. Worst case it says
      // "Follow" and the toggle surfaces the server error.
      statusLoaded.value = true
    }
  }

  async function toggleFollow(): Promise<void> {
    const id = toValue(targetUserId)

    // GATE
    if (!id || isSelf.value || isToggling.value) return

    isToggling.value = true
    const wasFollowing = isFollowing.value

    // EXECUTE (optimistic)
    isFollowing.value = !wasFollowing

    if (profileRef?.value) {
      profileRef.value = {
        ...profileRef.value,
        followers_count: profileRef.value.followers_count + (wasFollowing ? -1 : 1),
      }
    }
    if (wasFollowing) {
      authStore.decrementFollowing()
    }
    else {
      authStore.incrementFollowing()
    }

    try {
      if (wasFollowing) {
        await api(`/users/${id}/follow`, { method: 'DELETE' })
      }
      else {
        await api(`/users/${id}/follow`, { method: 'POST' })
      }
    }
    catch (err) {
      isFollowing.value = wasFollowing

      if (profileRef?.value) {
        profileRef.value = {
          ...profileRef.value,
          followers_count: profileRef.value.followers_count + (wasFollowing ? 1 : -1),
        }
      }

      if (wasFollowing) {
        authStore.incrementFollowing()
      }
      else {
        authStore.decrementFollowing()
      }

      // REACT
      const normalized = normalizeError(err)
      toast.add({
        title: wasFollowing ? 'Unfollow failed' : 'Follow failed',
        description: normalized.message,
        color: 'error',
      })
    }
    finally {
      isToggling.value = false
    }
  }

  const initialStatus = options?.initialStatus

  /**
   * Apply the seed if one covers the current id — but only while state hasn't
   * loaded yet. Initialize-only, never overwrite: once `statusLoaded` is
   * true (set here or by `fetchStatus`), this is a no-op, so a later
   * re-evaluation of the seed getter can never clobber the optimistic flip
   * `toggleFollow` writes at that point.
   */
  function applySeed(): boolean {
    if (statusLoaded.value) return false
    const seed = initialStatus ? toValue(initialStatus) : null
    if (!seed) return false

    // A caller building the seed from list-row fields yields a truthy object even
    // when the backend hasn't shipped the flags yet (FE deployed ahead of Laravel,
    // or a stale cached bundle). Without this check that seed would load `undefined`
    // as state and suppress the fetch, silently rendering "Follow" for people the
    // viewer already follows. Treat a non-boolean seed as absent and fall back to
    // fetching, so deploy order stays a performance concern, not a correctness one.
    if (typeof seed.is_following !== 'boolean' || typeof seed.is_followed_by !== 'boolean') {
      return false
    }

    isFollowing.value = seed.is_following
    isFollowedBy.value = seed.is_followed_by
    statusLoaded.value = true
    return true
  }

  watch(
    () => toValue(targetUserId),
    (newId, oldId) => {
      if (newId && newId !== oldId) {
        isFollowing.value = false
        isFollowedBy.value = false
        statusLoaded.value = false

        if (!applySeed()) void fetchStatus()
      }
    },
    { immediate: true },
  )

  // A list refetch can patch props in place (same id, new object) without
  // re-running the watch above. Re-evaluate the seed for that case — still
  // gated by the initialize-only rule in `applySeed`.
  if (initialStatus) {
    watch(() => toValue(initialStatus), () => {
      applySeed()
    })
  }

  return {
    isFollowing: readonly(isFollowing),
    isFollowedBy: readonly(isFollowedBy),
    isToggling: readonly(isToggling),
    statusLoaded: readonly(statusLoaded),

    isSelf,
    buttonLabel,
    buttonIcon,

    toggleFollow,
    fetchStatus,
  }
}
