/**
 * Fastify Session Plugin
 *
 * Registers @fastify/cookie and @fastify/session with Redis store
 * TTL: 24 hours (86400 seconds)
 * Session data is encrypted using SESSION_SECRET
 */

import FastifySession from '@fastify/session';
import FastifyCookie from '@fastify/cookie';
import RedisStore from 'fastify-session-redis-store';
import FastifyPlugin from 'fastify-plugin';

async function sessionPlugin(fastify) {
  // Register @fastify/cookie (required by @fastify/session)
  await fastify.register(FastifyCookie);

  // Create Redis store instance
  const store = new RedisStore({
    client: fastify.redis,
    ttl: 24 * 60 * 60, // 24 hours in seconds
  });

  // Register @fastify/session with Redis store
  await fastify.register(FastifySession, {
    store,
    secret: fastify.config.SESSION_SECRET,
    cookie: {
      path: '/',
      httpOnly: true,
      secure: fastify.config.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    },
  });
}

export default FastifyPlugin(sessionPlugin);
