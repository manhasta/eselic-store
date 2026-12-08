import Redis from 'ioredis';

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

export function getRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!globalForRedis.redis) {
    globalForRedis.redis = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    globalForRedis.redis.on('error', (err) => {
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Redis] Connection warning:', err.message);
      }
    });
  }
  return globalForRedis.redis;
}

export async function setReservationTTL(cartId: string, seconds = 600): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(`checkout:reserve:${cartId}`, Date.now().toString(), 'EX', seconds);
  } catch {
    // Graceful fallback to DB StockReservation.expiresAt
  }
}

export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return true;
  try {
    const count = await redis.incr(`ratelimit:${key}`);
    if (count === 1) {
      await redis.expire(`ratelimit:${key}`, windowSeconds);
    }
    return count <= limit;
  } catch {
    return true;
  }
}
