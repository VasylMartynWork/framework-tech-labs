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
 * - MONGO_URL: MongoDB connection string
 * - MONGO_DB_NAME: MongoDB database name
 */

export const envSchema = {
  type: 'object',
  required: ['PORT', 'NODE_ENV', 'ADMIN_API_KEY', 'MONGO_URL', 'MONGO_DB_NAME'],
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
      enum: ['development', 'production'],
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
    MONGO_URL: {
      type: 'string',
      description: 'MongoDB connection string',
    },
    MONGO_DB_NAME: {
      type: 'string',
      description: 'MongoDB database name',
    },
  },
};
