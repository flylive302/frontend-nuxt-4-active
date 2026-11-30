import type { ApiResponse, ResellerApiRow, UpdateDefaultResellerRequest } from '~/types/economy/reseller'
import { useApi } from '../shared/useApi'

export function useResellers() {
  const { api, normalizeError } = useApi()

  /**
   * @param signature - Optional partial match filter for signature field
   * @returns Promise resolving to array of reviewers
   */
  async function fetchResellers(signature?: string): Promise<ApiResponse<ResellerApiRow[]>> {
    const options = signature ? { params: { signature } } : {}
    return await api<ApiResponse<ResellerApiRow[]>>('/reviewers', options)
  }

  /**
   * Returns null in data field if no default is set.
   * @returns Promise resolving to current default reviewer or null
   */
  async function getDefaultReseller(): Promise<ApiResponse<ResellerApiRow | null>> {
    return await api<ApiResponse<ResellerApiRow | null>>('/user/default-reviewer')
  }

  /**
   * @param reviewerId - ID of the reviewer to set as default
   * @returns Promise resolving to the newly set default reviewer
   */
  async function updateDefaultReseller(reviewerId: number): Promise<ApiResponse<ResellerApiRow>> {
    const body: UpdateDefaultResellerRequest = { reviewer_id: reviewerId }
    return await api<ApiResponse<ResellerApiRow>>('/user/default-reviewer', {
      method: 'PUT',
      body
    })
  }

  return {
    fetchResellers,
    getDefaultReseller,
    updateDefaultReseller,
    normalizeError
  }
}
