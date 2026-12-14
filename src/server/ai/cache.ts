import crypto from "node:crypto";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 300;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const aiResponseCache = new Map<string, CacheEntry<unknown>>();

export function buildAiCacheKey(
  promptVersion: string,
  model: string,
  normalizedPayload: string,
): string {
  return crypto
    .createHash("sha256")
    .update(`${promptVersion}::${model}::${normalizedPayload}`)
    .digest("hex");
}

export function getCachedAiResponse<T>(key: string, nowMs: number = Date.now()): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= nowMs) {
    aiResponseCache.delete(key);
    return null;
  }
  // LRU yenileme
  aiResponseCache.delete(key);
  aiResponseCache.set(key, entry);
  return entry.value as T;
}

export function setCachedAiResponse<T>(
  key: string,
  value: T,
  ttlMs: number = SEVEN_DAYS_MS,
  nowMs: number = Date.now(),
): void {
  if (aiResponseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) {
      aiResponseCache.delete(oldestKey);
    }
  }
  aiResponseCache.set(key, {
    value,
    expiresAt: nowMs + ttlMs,
  });
}

export function clearAiCacheForTests(): void {
  aiResponseCache.clear();
}

