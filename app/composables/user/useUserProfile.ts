import type {
  UserProfile,
  ProfileGiftReceived,
  UserProfileResponse,
} from '~/types/user/user-profile'
import type { EquippedBadge } from '~/types/progression/badge'
import { DEFAULT_WEALTH_BADGE, DEFAULT_CHARM_BADGE } from '~/composables/shared/useLevelLookup'
import { createLogger } from '~/utils/logger'

const log = createLogger('[useUserProfile]')

interface UseUserProfileOptions {
  /** Number of gifts per pagination page */
  perPage?: number
}

/**
 * Uses local reactive state (no global store) for optimal memory management.
 *
 * @param signature - Reactive getter for the user's signature
 * @param options - Optional configuration
 * @returns Profile state and actions
 *
 * @example
 * ```vue
 * const signature = computed(() => route.params.UserSignature as string)
 * const { profile, loading, error, allGifts, fetchMoreGifts } = useUserProfile(signature)
 * ```
 */
export function useUserProfile(
  signature: MaybeRefOrGetter<string>,
  options: UseUserProfileOptions = {}
) {
  const { api, normalizeError } = useApi()
  const { getLevelFromXp } = useLevelLookup()

  const { perPage = 20 } = options

  const profile = ref<UserProfile | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  // Gifts pagination state (for loading beyond initial page)
  const giftsCursor = ref<string | null>(null)
  const giftsLoading = ref(false)
  const giftsHasMore = ref(true)
  const additionalGifts = ref<ProfileGiftReceived[]>([])

  const allGifts = computed<ProfileGiftReceived[]>(() => [
    ...(profile.value?.gifts_received ?? []),
    ...additionalGifts.value,
  ])

  const hasProfile = computed(() => profile.value !== null)

  const hasAgency = computed(() => profile.value?.agency != null)

  const hasRoom = computed(() => profile.value?.room_id != null)

  // Level info is derived, not stored: `getLevelFromXp` reads the bootstrap
  // store, so a profile fetched before bootstrap is ready self-corrects once
  // the level config lands (cold-install deep link).
  const wealthLevelInfo = computed(() =>
    profile.value ? getLevelFromXp(profile.value.wealth_xp, 'wealth') : null
  )
  const charmLevelInfo = computed(() =>
    profile.value ? getLevelFromXp(profile.value.charm_xp, 'charm') : null
  )

  /**
   * ⚠️ Deliberately the raw URL (the documented exception to "catalog pictures go through
   * `~/utils/imagekit`"): `pages/profile/[UserSignature].vue`
   * paints it at `w-7/12` (~240 CSS px), which needs the native file (512 px wide for level 1).
   * A smaller `w-` is visibly blurry (a baked w-48 was shipped and reviewed as such), and a
   * larger one makes ImageKit UPSCALE — more bytes, no sharpness. Measured: native
   * 110.7 KB vs w-512 106.3 KB, so a transform buys nothing here. Cut bytes by re-authoring
   * the animated art (20 frames dominate), not by under-sizing the request.
   */
  const wealthBadgeSrc = computed(() =>
    wealthLevelInfo.value?.badge?.image_url ?? DEFAULT_WEALTH_BADGE
  )

  /**
   * Charm badge image URL from computed level info — raw on purpose, see `wealthBadgeSrc`.
   */
  const charmBadgeSrc = computed(() =>
    charmLevelInfo.value?.badge?.image_url ?? DEFAULT_CHARM_BADGE
  )

  const wealthLevel = computed(() => wealthLevelInfo.value?.level ?? 0)

  const charmLevel = computed(() => charmLevelInfo.value?.level ?? 0)

  const equippedBadges = computed<EquippedBadge[]>(() => profile.value?.equipped_badges ?? [])

  async function fetchProfile(): Promise<void> {
    const sig = toValue(signature)
    if (!sig) {
      error.value = 'No signature provided'
      return
    }

    loading.value = true
    error.value = null
    profile.value = null
    additionalGifts.value = []
    giftsCursor.value = null
    giftsHasMore.value = true

    try {
      const response = await api<UserProfileResponse>(
        `/users/profile/${sig}`,
        { params: { per_page: perPage } }
      )

      profile.value = response.data

      giftsCursor.value = response.data.gifts_next_cursor ?? null
      giftsHasMore.value = response.data.gifts_has_more ?? false
    } catch (err) {
      const normalized = normalizeError(err)
      error.value = normalized.message
    } finally {
      loading.value = false
    }
  }

  async function fetchMoreGifts(): Promise<void> {
    const sig = toValue(signature)
    if (!sig || giftsLoading.value || !giftsHasMore.value) return

    giftsLoading.value = true

    try {
      const params: Record<string, unknown> = { per_page: perPage }
      if (giftsCursor.value) {
        params.cursor = giftsCursor.value
      }

      const response = await api<{
        status: 'success'
        data: ProfileGiftReceived[]
        meta: { next_cursor: string | null; has_more: boolean }
      }>(`/users/profile/${sig}/gifts`, { params })

      additionalGifts.value.push(...response.data)
      giftsCursor.value = response.meta.next_cursor
      giftsHasMore.value = response.meta.has_more
    } catch (err) {
      log.warn('Failed to load more gifts', err)
    } finally {
      giftsLoading.value = false
    }
  }

  function resetProfile(): void {
    profile.value = null
    loading.value = false
    error.value = null
    additionalGifts.value = []
    giftsCursor.value = null
    giftsHasMore.value = true
    giftsLoading.value = false
  }

  watch(
    () => toValue(signature),
    async (newSig, oldSig) => {
      if (newSig && newSig !== oldSig) {
        await fetchProfile()
      }
    },
    { immediate: true }
  )

  return {
    profile: readonly(profile),
    loading: readonly(loading),
    error: readonly(error),

    hasProfile,
    hasAgency,
    hasRoom,
    allGifts,

    wealthLevel,
    charmLevel,
    wealthBadgeSrc,
    charmBadgeSrc,

    equippedBadges,

    giftsLoading: readonly(giftsLoading),
    giftsHasMore: readonly(giftsHasMore),

    fetchProfile,
    fetchMoreGifts,
    resetProfile,
  }
}
