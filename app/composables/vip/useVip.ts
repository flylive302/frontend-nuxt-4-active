import type {
  VipLevel,
  VipStatus,
  VipApiResponse,
  VipPurchaseResult,
} from '~/types/vip/vip-level'
import { useApi } from '../shared/useApi'

export function useVip() {
  const { api, normalizeError } = useApi()
  const authStore = useAuthStore()

  /**
   * Current user's VIP level number (0 = no VIP).
   */
  const currentLevel = computed(() => authStore.user?.vip_level ?? 0)

  const isVip = computed(() => currentLevel.value > 0)

  const expiresAt = computed(() => authStore.user?.vip_expires_at ?? null)

  /**
   * @returns Promise resolving to array of VIP levels
   */
  async function fetchLevels(): Promise<VipLevel[]> {
    const response = await api<VipApiResponse<VipLevel[]>>('/vip/levels')
    return response.data
  }

  /**
   * @returns Promise resolving to VIP status
   */
  async function fetchStatus(): Promise<VipStatus> {
    const response = await api<VipApiResponse<VipStatus>>('/vip/status')
    return response.data
  }

  /**
   * @param vipLevelId - ID of the VIP level to purchase
   * @returns Promise resolving to purchase result
   */
  async function purchaseVip(vipLevelId: number): Promise<VipPurchaseResult> {
    // a UUID per click makes the call idempotent on the backend. A
    // fast-double-click or HTTP retry sends the same key and gets the same
    // success response without a second deduction or VIP extension.
    const response = await api<VipApiResponse<VipPurchaseResult>>(`/vip/${vipLevelId}/purchase`, {
      method: 'POST',
      body: { idempotency_key: crypto.randomUUID() },
    })
    return response.data
  }

  /**
   * Gift VIP to another user (must be a follower or following).
   * @param vipLevelId - ID of the VIP level to gift
   * @param recipientId - ID of the recipient user
   * @returns Promise resolving to purchase result
   */
  async function giftVip(
    vipLevelId: number,
    recipientId: number,
  ): Promise<VipPurchaseResult> {
    const response = await api<VipApiResponse<VipPurchaseResult>>('/vip/gift', {
      method: 'POST',
      body: {
        vip_level_id: vipLevelId,
        recipient_id: recipientId,
        idempotency_key: crypto.randomUUID(),
      },
    })
    return response.data
  }

  return {
    currentLevel,
    isVip,
    expiresAt,
    fetchLevels,
    fetchStatus,
    purchaseVip,
    giftVip,
    normalizeError,
  }
}
