import Redis from 'ioredis';
import { config } from './index';
import { logger } from '../utils/logger';

let redisClient: Redis;
let subscriberClient: Redis;

function createRedisClient(): Redis {
  const client = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    db: config.redis.db,
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3,
  });

  client.on('error', (err) => {
    logger.error('Redis connection error', { error: err.message });
  });

  client.on('connect', () => {
    logger.info('Redis connected');
  });

  return client;
}

export function getRedis(): Redis {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  return redisClient;
}

export function getSubscriber(): Redis {
  if (!subscriberClient) {
    subscriberClient = createRedisClient();
  }
  return subscriberClient;
}

export function getTenantCacheKey(tenantId: string, key: string): string {
  return `tenant:${tenantId}:${key}`;
}

export async function checkRedisConnection(): Promise<boolean> {
  try {
    const client = getRedis();
    const result = await client.ping();
    return result === 'PONG';
  } catch (error) {
    logger.error('Redis connection check failed', { error });
    return false;
  }
}

export async function destroyRedisConnections(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
  }
  if (subscriberClient) {
    await subscriberClient.quit();
  }
  logger.info('Redis connections destroyed');
}

export async function closeRedis(): Promise<void> {
  await destroyRedisConnections();
}
