import "server-only";

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;

const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * Fixed-window limit per IP, held in memory. Each server instance keeps its own
 * count, so this slows down abuse of a shared link but is not a hard cap.
 * Returns the seconds to wait, or 0 when the request is allowed.
 */
export function checkRateLimit(ip: string, now = Date.now()): number {
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key);
  }

  const entry = hits.get(ip);
  if (!entry) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return 0;
  }
  if (entry.count >= MAX_REQUESTS) return Math.ceil((entry.resetAt - now) / 1000);
  entry.count += 1;
  return 0;
}
