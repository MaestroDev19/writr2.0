interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const profileCache = new Map<string, CacheEntry<Record<string, unknown>>>();
const CACHE_TTL_MS = 60 * 1000;
const MAX_PROFILE_CACHE_SIZE = 2000;

export function getCachedProfile(userId: string): Record<string, unknown> | null {
  const entry = profileCache.get(userId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    profileCache.delete(userId);
    return null;
  }
  return entry.data;
}

export function setCachedProfile(userId: string, data: Record<string, unknown>): void {
  if (profileCache.size >= MAX_PROFILE_CACHE_SIZE) {
    const oldestKey = profileCache.keys().next().value;
    if (oldestKey) profileCache.delete(oldestKey);
  }
  profileCache.set(userId, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function evictCachedProfile(userId: string): void {
  profileCache.delete(userId);
}
