export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const slidingWindows = new Map<string, number[]>();
const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now(),
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const timestamps = (slidingWindows.get(key) ?? []).filter((ts) => ts > cutoff);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    slidingWindows.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  timestamps.push(nowMs);
  slidingWindows.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    retryAfterSec: 0,
  };
}

export function checkLoginLockout(
  identifier: string,
  nowMs: number = Date.now(),
): { locked: boolean; retryAfterSec: number } {
  const normalized = identifier.trim().toLowerCase();
  const state = loginFailures.get(normalized);
  if (!state) {
    return { locked: false, retryAfterSec: 0 };
  }
  if (state.lockedUntil > nowMs) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((state.lockedUntil - nowMs) / 1000)),
    };
  }
  if (state.lockedUntil > 0 && state.lockedUntil <= nowMs) {
    loginFailures.delete(normalized);
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordFailedLogin(identifier: string, nowMs: number = Date.now()): number {
  const normalized = identifier.trim().toLowerCase();
  const prev = loginFailures.get(normalized) ?? { count: 0, lockedUntil: 0 };
  const nextCount = prev.count + 1;
  const lockedUntil = nextCount >= MAX_FAILED_LOGINS ? nowMs + LOCKOUT_DURATION_MS : 0;
  loginFailures.set(normalized, { count: nextCount, lockedUntil });
  return nextCount;
}

export function clearFailedLogins(identifier: string): void {
  loginFailures.delete(identifier.trim().toLowerCase());
}

export function resetRateLimitsForTests(): void {
  slidingWindows.clear();
  loginFailures.clear();
}

