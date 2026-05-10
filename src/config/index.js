/**
 * Application configuration using @fastify/env
 *
 * This module exports a schema for environment variable validation.
 * The actual validation is done by the @fastify/env plugin in index.js
 *
 * Environment variables:
 * - NODE_ENV: 'development' or 'production'
 * - PORT: Server port (default: 3000)
 * - HOSTNAME: Server hostname (default: localhost)
 * - ADMIN_API_KEY: API key for admin endpoints
 * - CORS_ORIGIN: CORS origin configuration
 * - MYSQL_HOST: MySQL host
 * - MYSQL_PORT: MySQL port
 * - MYSQL_USER: MySQL user
 * - MYSQL_PASSWORD: MySQL password
 * - MYSQL_DB: MySQL database name
 * - REDIS_HOST: Redis host
 * - REDIS_PORT: Redis port
 * - JWT_SECRET: Secret key for signing JWT tokens
 * - JWT_ACCESS_TOKEN_TTL: Access token TTL in seconds (default: 900 = 15 minutes)
 * - JWT_REFRESH_TOKEN_TTL: Refresh token TTL in seconds (default: 604800 = 7 days)
 */

export const envSchema = {
  type: 'object',
  required: [
    'PORT',
    'NODE_ENV',
    'ADMIN_API_KEY',
    'MYSQL_HOST',
    'MYSQL_PORT',
    'MYSQL_USER',
    'MYSQL_PASSWORD',
    'MYSQL_DB',
    'REDIS_HOST',
    'REDIS_PORT',
    'JWT_SECRET',
  ],
  properties: {
    PORT: {
      type: 'string',
      default: '3000',
    },
    HOSTNAME: {
      type: 'string',
      default: 'localhost',
    },
    NODE_ENV: {
      type: 'string',
      enum: ['development', 'production', 'test'],
      default: 'development',
    },
    ADMIN_API_KEY: {
      type: 'string',
      description: 'API key for admin endpoints',
    },
    CORS_ORIGIN: {
      type: 'string',
      default: '*',
    },
    MYSQL_HOST: {
      type: 'string',
      default: 'localhost',
    },
    MYSQL_PORT: {
      type: 'string',
      default: '3306',
    },
    MYSQL_USER: {
      type: 'string',
    },
    MYSQL_PASSWORD: {
      type: 'string',
    },
    MYSQL_DB: {
      type: 'string',
    },
    REDIS_HOST: {
      type: 'string',
      default: 'localhost',
    },
    REDIS_PORT: {
      type: 'string',
      default: '6379',
    },
    JWT_SECRET: {
      type: 'string',
      description: 'Secret key for signing JWT tokens',
    },
    JWT_ACCESS_TOKEN_TTL: {
      type: 'string',
      default: '900',
      description: 'Access token TTL in seconds (15 minutes)',
    },
    JWT_REFRESH_TOKEN_TTL: {
      type: 'string',
      default: '604800',
      description: 'Refresh token TTL in seconds (7 days)',
    },
  },
};
