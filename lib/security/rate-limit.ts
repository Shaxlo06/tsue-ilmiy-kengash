// Oddiy sliding-window rate limiter (bitta instans uchun).
// Ko'p instansli production'da Upstash Redis / Vercel Firewall bilan almashtiring (SECURITY.md).
type Bucket = { hits: number[] };
const g = globalThis as unknown as { __rl?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = (g.__rl ??= new Map<string, Bucket>());

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) {
    buckets.set(key, b);
    return { ok: false, retryAfterMs: windowMs - (now - b.hits[0]) };
  }
  b.hits.push(now);
  buckets.set(key, b);
  return { ok: true, retryAfterMs: 0 };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}
