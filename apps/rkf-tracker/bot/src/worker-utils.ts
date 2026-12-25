// Shared security helpers for RKF Tracker Bot Worker

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i]! ^ bb[i]!;
  }
  return diff === 0;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const memBuckets = new Map<string, RateBucket>();

export async function checkIpRateLimit(
  request: Request,
  bucketPrefix: string,
  limit = 10,
  windowSec = 60,
  kv?: KVNamespace,
): Promise<boolean> {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const memKey = `${bucketPrefix}:${ip}`;

  if (memBuckets.size > 5000) {
    for (const [k, v] of memBuckets.entries()) {
      if (now > v.resetAt) memBuckets.delete(k);
    }
  }

  const mem = memBuckets.get(memKey);
  if (mem && now <= mem.resetAt && mem.count >= limit) {
    return false;
  }

  if (kv) {
    try {
      const windowKey = `rl:${bucketPrefix}:${ip}:${Math.floor(now / (windowSec * 1000))}`;
      const raw = await kv.get(windowKey);
      const count = (raw ? parseInt(raw, 10) : 0) + 1;
      await kv.put(windowKey, String(count), { expirationTtl: windowSec * 2 });
      memBuckets.set(memKey, { count, resetAt: now + windowSec * 1000 });
      return count <= limit;
    } catch {
      // Fallback to in-memory limiter if KV is unavailable
    }
  }

  if (!mem || now > mem.resetAt) {
    memBuckets.set(memKey, { count: 1, resetAt: now + windowSec * 1000 });
    return true;
  }

  mem.count++;
  return mem.count <= limit;
}
