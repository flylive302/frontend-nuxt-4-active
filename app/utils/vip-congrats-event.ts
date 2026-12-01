type VipCongratsCallback = (vipLevel: number) => void

const listeners: Set<VipCongratsCallback> = new Set()

/**
 * Minimal event bus for VIP congratulations.
 * Emitted from socket events, consumed by VIP page.
 */
export const vipCongratsEvent = {
  /**
   * @returns Cleanup function to unsubscribe
   */
  on(callback: VipCongratsCallback): () => void {
    listeners.add(callback)
    return () => listeners.delete(callback)
  },

  emit(vipLevel: number): void {
    listeners.forEach(cb => cb(vipLevel))
  },
}
