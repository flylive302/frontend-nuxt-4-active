import type { MinimalUser } from '~/types/user/bootstrap'
import { useApi } from '../shared/useApi'

interface FollowListResponse {
  success: boolean
  data: MinimalUser[]
}

export function useVipGift() {
  const { api, normalizeError } = useApi()

  const isModalOpen = ref(false)
  const recipients = ref<MinimalUser[]>([])
  const selectedRecipient = ref<MinimalUser | null>(null)
  const isLoading = ref(false)
  const searchQuery = ref('')

  const filteredRecipients = computed(() => {
    const query = searchQuery.value.toLowerCase().trim()
    if (!query) return recipients.value

    return recipients.value.filter(
      user =>
        user.name.toLowerCase().includes(query)
        || user.signature.toLowerCase().includes(query),
    )
  })

  async function fetchRecipients(): Promise<void> {
    isLoading.value = true

    try {
      const [followers, followings] = await Promise.all([
        api<FollowListResponse>('/user/followers'),
        api<FollowListResponse>('/user/followings'),
      ])

      const userMap = new Map<number, MinimalUser>()
      for (const user of [...followers.data, ...followings.data]) {
        userMap.set(user.id, user)
      }
      recipients.value = Array.from(userMap.values())
    }
    finally {
      isLoading.value = false
    }
  }

  async function openModal(): Promise<void> {
    isModalOpen.value = true
    selectedRecipient.value = null
    searchQuery.value = ''

    if (recipients.value.length === 0) {
      await fetchRecipients()
    }
  }

  function closeModal(): void {
    isModalOpen.value = false
    selectedRecipient.value = null
    searchQuery.value = ''
  }

  function selectRecipient(user: MinimalUser): void {
    selectedRecipient.value = user
  }

  return {
    isModalOpen,
    recipients,
    selectedRecipient,
    filteredRecipients,
    isLoading,
    searchQuery,
    openModal,
    closeModal,
    selectRecipient,
    fetchRecipients,
    normalizeError,
  }
}
