export type AssetType = 'svga' | 'video' | 'image' | 'json' | string

/**
 * - critical: Top N gifts, download immediately
 * - high: Important but can wait
 * - normal: Standard priority
 * - low: Background download when idle
 */
export type AssetPriority = 'critical' | 'high' | 'normal' | 'low'

/**
 * Used to group manual/page assets without creating separate pipelines.
 * 'runtime' = cached ad-hoc at play time (SVGA read-through), not part of any
 * bootstrap manifest — exempt from catalog-diff eviction, staleness only.
 */
export type AssetScope = 'gift' | 'badge' | 'mall' | 'wallet' | 'global' | 'manual' | 'vip' | 'runtime'

export type DownloadStatus = 'pending' | 'downloading' | 'complete' | 'failed'

/**
 * Asset metadata stored in IndexedDB.
 * Tracks download state and enables smart invalidation.
 */
export interface AssetMetadata {
  url: string
  assetType: AssetType
  priority: AssetPriority
  scope: AssetScope
  /** Optional grouping key for a page or feature */
  groupKey?: string
  /** Size in bytes (from Content-Length or backend) */
  sizeBytes: number | null
  /** Associated gift ID (if gift asset) */
  giftId?: number
  /** Associated badge ID (if badge asset) */
  badgeId?: number
  downloadedAt: number
  lastAccessedAt: number
  retryCount: number
}

export interface EnqueueItem {
  url: string
  assetType: AssetType
  /** Priority (lower sort_order = higher priority) */
  priority: AssetPriority
  scope: AssetScope
  /** Optional grouping key for a page or feature */
  groupKey?: string
  giftId?: number
  badgeId?: number
  sortOrder?: number
}

export interface DownloadQueueItem extends EnqueueItem {
  status: DownloadStatus
  retryCount: number
  error?: string
}

export interface DownloadProgress {
  total: number
  completed: number
  failed: number
  currentUrl: string | null
  bytesDownloaded: number
  bytesTotal: number
}

export interface NetworkInfo {
  isOnline: boolean
  connectionType: 'wifi' | 'cellular' | 'ethernet' | 'none' | 'unknown'
  effectiveType: '4g' | '3g' | '2g' | 'slow-2g' | 'unknown'
  saveData: boolean
}

/**
 * Payload for asset:invalidate socket event.
 */
export interface AssetInvalidatePayload {
  url: string
  giftId?: number
  badgeId?: number
  /** Priority for re-download */
  priority?: 'critical' | 'normal'
  reason?: string
}

/**
 * Options for manual asset enqueue.
 */
export interface EnqueueOptions {
  priority: AssetPriority
  assetType: AssetType
  scope: AssetScope
  groupKey?: string
  giftId?: number
  badgeId?: number
}