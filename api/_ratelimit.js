import { Redis } from '@upstash/redis';

let redis;
function getRedis() {
  if (redis !== undefined) return redis;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  return redis;
}

// Fixed daily window per user and bucket (UTC day). Returns
// { ok, limit, used, retryAfterSeconds }. Fails closed if Redis errors, so a
// storage outage can't turn into unbounded AI spend; allows requests only when
// Redis isn't configured at all (local dev).
export async function checkDailyLimit(userId, bucket, limit) {
  const r = getRedis();
  if (!r) return { ok: true, limit, used: 0, retryAfterSeconds: 0 };

  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const key = `ft:rl:${bucket}:${userId}:${day}`;
  const endOfDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const retryAfterSeconds = Math.max(1, Math.ceil((endOfDay - now.getTime()) / 1000));

  try {
    const used = await r.incr(key);
    if (used === 1) await r.expire(key, 60 * 60 * 26);
    return { ok: used <= limit, limit, used, retryAfterSeconds };
  } catch (err) {
    console.error('rate limit check failed:', err?.message || err);
    return { ok: false, limit, used: 0, retryAfterSeconds: 60 };
  }
}

export function limitFromEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function sendLimited(res, result, what) {
  res.setHeader('retry-after', String(result.retryAfterSeconds));
  res.status(429).json({
    error:
      result.used > result.limit
        ? `Daily limit reached: ${result.limit} ${what} per day. It resets at midnight UTC.`
        : 'Usage limit check is temporarily unavailable. Please try again in a minute.',
  });
}
