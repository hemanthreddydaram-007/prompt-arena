export interface RateLimitResult {
  limited: boolean;
  retryAfterSeconds: number;
}

export type RateLimiter = (ip: string) => RateLimitResult;

/**
 * Creates a process-local fixed-window rate limiter with an injectable clock
 * and bounded map cleanup for expired entries.
 */
export function createRateLimiter(
  windowMs: number,
  maxRequests: number,
  nowFn: () => number = Date.now
): RateLimiter {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function checkRateLimit(ip: string): RateLimitResult {
    const now = nowFn();
    if (hits.size > 1000) {
      for (const [key, val] of hits.entries()) {
        if (now > val.resetAt) hits.delete(key);
      }
    }

    const entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return { limited: false, retryAfterSeconds: 0 };
    }

    if (entry.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      return { limited: true, retryAfterSeconds };
    }

    entry.count += 1;
    return { limited: false, retryAfterSeconds: 0 };
  };
}
