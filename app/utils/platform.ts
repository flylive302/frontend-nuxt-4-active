let _isIOS: boolean | null = null

/**
 * Handles iPad desktop mode (reports as Mac with touch support).
 * SSR-safe — returns false on server.
 */
export function isIOSDevice(): boolean {
  if (_isIOS !== null) return _isIOS

  if (typeof navigator === 'undefined') {
    _isIOS = false
    return false
  }

  const ua = navigator.userAgent
  const isClassicIOS = /iPhone|iPad|iPod/.test(ua)
  const isIPadDesktop = ua.includes('Macintosh') && 'ontouchend' in document

  _isIOS = isClassicIOS || isIPadDesktop
  return _isIOS
}

/**
 * On iOS, swaps `.webm` extension to `.mov` (HEVC).
 *
 * @param url - Original video URL (e.g. `https://cdn.example.com/gift.webm`)
 * @returns Platform-appropriate URL
 */
export function resolveVideoUrl(url: string): string {
  if (!url || !isIOSDevice()) return url
  if (url.endsWith('.webm')) return `${url.slice(0, -5)}.mov`
  return url
}
