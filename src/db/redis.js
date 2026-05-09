/**
 * Redis plugin for Fastify
 * Provides a shared Redis client via fastify.redis
 */

import fp from 'fastify-plugin';
import fastifyRedis from '@fastify/redis';

async function redisPlugin(fastify) {
  const { REDIS_HOST, REDIS_PORT } = fastify.config;

  await fastify.register(fastifyRedis, {
    host: REDIS_HOST,
    port: Number(REDIS_PORT),
  });
}

export default fp(redisPlugin, { name: 'redis' });
