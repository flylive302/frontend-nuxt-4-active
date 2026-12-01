/**
 * Health / connectivity probe (ARCHITECTURE: pages stay free of $fetch).
 *
 * this used to issue a bare, RELATIVE fetch to
 * the v1 health path. A relative URL resolves against the FRONTEND's origin,
 * where nothing serves it: there is no matching Nitro server route, no route
 * rule, and the native shim does not rewrite it. The real endpoint lives on the
 * API (`GET /api/v1/health`, `backend/routes/api.php`), and `apiBase` already
 * ends in `/api/v1` — so the correct call is `api('/health')`.
 */

/** Matches the previous probe's budget; the shared client's default is longer. */
const PROBE_TIMEOUT_MS = 5000

export function useConnectivityProbe() {
  const { api } = useApi()

  /**
   * @returns True when the health endpoint answers, false on any failure.
   */
  async function probeHealth(): Promise<boolean> {
    try {
      await api('/health', { timeout: PROBE_TIMEOUT_MS })
      return true
    } catch {
      return false
    }
  }

  return { probeHealth }
}
