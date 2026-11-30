// Deliberately NOT a platform source for Sentry. This distinguishes browser
// vs installed-PWA by `display-mode`, never whether the code runs inside the
// Capacitor native shell, and it only ever feeds an HTTP header. The Sentry
// platform tag (android vs web) is resolved separately, from
// `Capacitor.isNativePlatform()`, by `~/utils/client-platform.ts` — see that
// file for why this composable can't answer the same question.

import { useMediaQuery } from '@vueuse/core'

export type ClientType = 'web' | 'pwa'

export function useClientInfo() {
  const isPwa = useMediaQuery('(display-mode: standalone)')

  const clientType = computed<ClientType>(() => {
    if (import.meta.server) return 'web'
    return isPwa.value ? 'pwa' : 'web'
  })

  return {
    clientType,
    isPwa,
  }
}

// Singleton for non-reactive contexts

let _cachedClientType: ClientType | null = null

/**
 * Gets client type synchronously (for use in API interceptor).
 */
export function getClientType(): ClientType {
  if (import.meta.server) return 'web'
  
  if (_cachedClientType) return _cachedClientType
  
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  _cachedClientType = isStandalone ? 'pwa' : 'web'
  
  return _cachedClientType
}
