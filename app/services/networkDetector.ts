import type { NetworkInfo } from '~/types/asset/asset'


type ConnectionChangeCallback = (info: NetworkInfo) => void

const callbacks: Set<ConnectionChangeCallback> = new Set()
let isInitialized = false

function getConnection(): NetworkInformation | null {
  if (typeof navigator === 'undefined') return null
  return (navigator as Navigator & { connection?: NetworkInformation }).connection ?? null
}

function mapConnectionType(type: string | undefined): NetworkInfo['connectionType'] {
  if (!type) return 'unknown'
  switch (type.toLowerCase()) {
    case 'wifi':
      return 'wifi'
    case 'cellular':
      return 'cellular'
    case 'ethernet':
      return 'ethernet'
    case 'none':
      return 'none'
    default:
      return 'unknown'
  }
}

function mapEffectiveType(type: string | undefined): NetworkInfo['effectiveType'] {
  if (!type) return 'unknown'
  switch (type.toLowerCase()) {
    case '4g':
      return '4g'
    case '3g':
      return '3g'
    case '2g':
      return '2g'
    case 'slow-2g':
      return 'slow-2g'
    default:
      return 'unknown'
  }
}

function handleConnectionChange(): void {
  const info = getNetworkInfo()
  callbacks.forEach((cb) => cb(info))
}

export function getNetworkInfo(): NetworkInfo {
  if (typeof navigator === 'undefined') {
    return {
      isOnline: true,
      connectionType: 'unknown',
      effectiveType: 'unknown',
      saveData: false,
    }
  }

  const connection = getConnection()

  return {
    isOnline: navigator.onLine,
    connectionType: mapConnectionType(connection?.type),
    effectiveType: mapEffectiveType(connection?.effectiveType),
    saveData: connection?.saveData ?? false,
  }
}

export function isCellular(): boolean {
  const info = getNetworkInfo()
  return info.connectionType === 'cellular'
}

/**
 * Check if the connection may cost the user money. Conservative: only a known
 * Wi-Fi or ethernet link without Data Saver counts as unmetered. `unknown`
 * (iOS WKWebView and most desktop browsers expose no connection type) and
 * `none` are treated as metered (operator decision).
 */
export function isMeteredConnection(): boolean {
  const info = getNetworkInfo()
  if (info.saveData) return true
  return info.connectionType !== 'wifi' && info.connectionType !== 'ethernet'
}

export function onConnectionChange(callback: ConnectionChangeCallback): () => void {
  callbacks.add(callback)

  if (!isInitialized && typeof window !== 'undefined') {
    const connection = getConnection()
    if (connection) {
      connection.addEventListener('change', handleConnectionChange)
    }
    window.addEventListener('online', handleConnectionChange)
    window.addEventListener('offline', handleConnectionChange)
    isInitialized = true
  }

  return () => {
    callbacks.delete(callback)
  }
}

export function isNetworkInfoSupported(): boolean {
  return getConnection() !== null
}

interface NetworkInformation extends EventTarget {
  readonly type?: string
  readonly effectiveType?: string
  readonly saveData?: boolean
  readonly downlink?: number
  readonly rtt?: number
  addEventListener(type: 'change', listener: () => void): void
  removeEventListener(type: 'change', listener: () => void): void
}
