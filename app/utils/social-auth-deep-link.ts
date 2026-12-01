// Pure function — no Vue/Capacitor/network deps. Extracts the result of a
// native social-auth round-trip from the custom-scheme return URL the backend
// redirects to: `com.flylive.app://callback?code=…` or `?error=…`.
//
// Tokens and `is_new` are NOT in the URL on native — only a single-use `code`
// (or an `error` message). See ADR 0011.

export interface SocialAuthDeepLinkResult {
  code?: string
  error?: string
}

/**
 * Uses the URL API (handles the dotted custom scheme) with a regex fallback for
 * any string the URL constructor rejects. Unknown/garbage input yields an empty
 * result — the caller treats that as "not a callback URL".
 */
export function parseSocialAuthDeepLink(url: string): SocialAuthDeepLinkResult {
  if (!url) return {}

  const query = extractQuery(url)
  if (!query) return {}

  const params = new URLSearchParams(query)
  const code = params.get('code') ?? undefined
  const error = params.get('error') ?? undefined

  return { code, error }
}

function extractQuery(url: string): string | null {
  try {
    return new URL(url).search.replace(/^\?/, '') || null
  } catch {
    const idx = url.indexOf('?')
    return idx === -1 ? null : url.slice(idx + 1) || null
  }
}
