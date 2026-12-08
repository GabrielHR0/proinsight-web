export interface PageResponse<T> {
  content: T[]
  nextCursor?: string | null
  hasMore?: boolean
  totalElements?: number | null
}

/**
 * Normalizes paginated backend responses (`PageResponse<T>`) or plain arrays (`T[]`) into `T[]`.
 */
export function unwrapPage<T>(payload: T[] | PageResponse<T> | null | undefined): T[] {
  if (Array.isArray(payload)) return payload
  if (payload && typeof payload === 'object' && Array.isArray(payload.content)) {
    return payload.content
  }
  return []
}
