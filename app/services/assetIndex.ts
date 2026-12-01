import type { AssetMetadata } from '~/types/asset/asset'
import { ASSET_CONFIG } from '~/constants/asset'
import { createLogger } from '~/utils/logger'

const log = createLogger('[AssetIndex]')

let dbPromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB not available'))
  }

  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(ASSET_CONFIG.IDB_NAME, ASSET_CONFIG.IDB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result

      if (!db.objectStoreNames.contains(ASSET_CONFIG.IDB_STORE)) {
        const store = db.createObjectStore(ASSET_CONFIG.IDB_STORE, { keyPath: 'url' })

        store.createIndex('giftId', 'giftId', { unique: false })
        store.createIndex('priority', 'priority', { unique: false })
        store.createIndex('downloadedAt', 'downloadedAt', { unique: false })


      }
    }

    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      db.onclose = () => {
        dbPromise = null
      }
      resolve(db)
    }

    request.onerror = () => {
      reject(request.error)
    }
  })

  return dbPromise
}

async function getStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await openDatabase()
  try {
    return db.transaction(ASSET_CONFIG.IDB_STORE, mode).objectStore(ASSET_CONFIG.IDB_STORE)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'InvalidStateError') {
      dbPromise = null
      const freshDb = await openDatabase()
      return freshDb.transaction(ASSET_CONFIG.IDB_STORE, mode).objectStore(ASSET_CONFIG.IDB_STORE)
    }
    throw e
  }
}

function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function initAssetIndex(): Promise<void> {
  if (typeof indexedDB === 'undefined') return

  try {
    await openDatabase()

  } catch (e) {
    log.warn('Failed to initialize asset index', e)
  }
}

export async function upsert(metadata: AssetMetadata): Promise<void> {
  try {
    const store = await getStore('readwrite')
    await promisifyRequest(store.put(metadata))
  } catch (e) {
    log.warn('Failed to upsert asset metadata', e)
  }
}

export async function get(url: string): Promise<AssetMetadata | null> {
  try {
    const store = await getStore('readonly')
    const result = await promisifyRequest(store.get(url))
    return result ?? null
  } catch (e) {
    log.warn('Failed to get asset metadata', e)
    return null
  }
}

export async function remove(url: string): Promise<void> {
  try {
    const store = await getStore('readwrite')
    await promisifyRequest(store.delete(url))

  } catch (e) {
    log.warn('Failed to remove asset metadata', e)
  }
}

export async function getByGiftId(giftId: number): Promise<AssetMetadata[]> {
  try {
    const store = await getStore('readonly')
    const index = store.index('giftId')
    const result = await promisifyRequest(index.getAll(giftId))
    return result
  } catch (e) {
    log.warn('Failed to get assets by gift ID', e)
    return []
  }
}

export async function getAllByPriority(): Promise<AssetMetadata[]> {
  try {
    const store = await getStore('readonly')
    const result = await promisifyRequest(store.getAll())

    const priorityOrder: Record<string, number> = { critical: 0, high: 1, normal: 2, low: 3 }
    return result.sort(
      (a, b) => (priorityOrder[a.priority] ?? 4) - (priorityOrder[b.priority] ?? 4)
    )
  } catch (e) {
    log.warn('Failed to get all assets by priority', e)
    return []
  }
}

export async function getStale(days: number = ASSET_CONFIG.STALE_DAYS): Promise<AssetMetadata[]> {
  try {
    const store = await getStore('readonly')
    const result = await promisifyRequest(store.getAll())

    const threshold = Date.now() - days * 24 * 60 * 60 * 1000
    return result.filter((m) => m.downloadedAt < threshold)
  } catch (e) {
    log.warn('Failed to get stale assets', e)
    return []
  }
}

export async function getAll(): Promise<AssetMetadata[]> {
  try {
    const store = await getStore('readonly')
    return await promisifyRequest(store.getAll())
  } catch (e) {
    log.warn('Failed to get all assets', e)
    return []
  }
}

export async function clearAll(): Promise<void> {
  try {
    const store = await getStore('readwrite')
    await promisifyRequest(store.clear())
  } catch (e) {
    log.warn('Failed to clear asset index', e)
  }
}

export async function updateLastAccessed(url: string): Promise<void> {
  try {
    const metadata = await get(url)
    if (metadata) {
      metadata.lastAccessedAt = Date.now()
      await upsert(metadata)
    }
  } catch (e) {
    log.warn('Failed to update last accessed timestamp', e)
  }
}

export async function count(): Promise<number> {
  try {
    const store = await getStore('readonly')
    return await promisifyRequest(store.count())
  } catch (e) {
    log.warn('Failed to count assets', e)
    return 0
  }
}
