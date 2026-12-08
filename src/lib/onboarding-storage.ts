export const EXPLORE_FIRST_KEY_PREFIX = 'proinsight_explore_first_'

export function getExploreFirstKey(userId: string): string {
  return `${EXPLORE_FIRST_KEY_PREFIX}${userId}`
}

export function isExploreFirstDismissed(userId?: string | null): boolean {
  if (!userId || typeof window === 'undefined') return false
  return localStorage.getItem(getExploreFirstKey(userId)) === 'true'
}

export function setExploreFirstDismissed(userId?: string | null): void {
  if (!userId || typeof window === 'undefined') return
  localStorage.setItem(getExploreFirstKey(userId), 'true')
}

export function clearExploreFirstDismissed(userId?: string | null): void {
  if (!userId || typeof window === 'undefined') return
  localStorage.removeItem(getExploreFirstKey(userId))
}

export function clearAllExploreFirstDismissed(): void {
  if (typeof window === 'undefined') return
  const keysToRemove: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && key.startsWith(EXPLORE_FIRST_KEY_PREFIX)) {
      keysToRemove.push(key)
    }
  }
  keysToRemove.forEach((key) => localStorage.removeItem(key))
}
