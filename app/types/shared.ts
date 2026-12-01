/**
 * @template T - The item type in the list
 */
export interface PaginatedList<T> {
  /** Items loaded so far (accumulates across pages) */
  items: T[]
  loading: boolean
  error: string | null
  hasMore: boolean
  cursor: string | null
}

export function createPaginatedList<T>(): PaginatedList<T> {
  return {
    items: [],
    loading: false,
    error: null,
    hasMore: true,
    cursor: null,
  }
}
