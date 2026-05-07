/**
 * Drizzle plugin for Fastify
 * Provides a Drizzle client via fastify.db
 */

import fp from 'fastify-plugin';
import { drizzle } from 'drizzle-orm/mysql2';
import { books } from './schema.js';

async function drizzlePlugin(fastify) {
  if (!fastify.mysql) {
    throw new Error('MySQL pool must be registered before the Drizzle plugin');
  }

  const database = drizzle(fastify.mysql, { schema: { books }, mode: 'default' });

  fastify.decorate('db', database);
}

export default fp(drizzlePlugin, { name: 'drizzle' });
