/**
 * Main Fastify application file
 *
 * Sets up:
 * - Fastify server with pino logger
 * - Environment variable validation with @fastify/env
 * - Security headers with @fastify/helmet
 * - CORS support with @fastify/cors
 * - Helper methods with @fastify/sensible
 * - Graceful shutdown handling
 * - Error handling and logging
 * - Request logging
 */

import Fastify from 'fastify';
import FastifyEnv from '@fastify/env';
import FastifyCors from '@fastify/cors';
import FastifyHelmet from '@fastify/helmet';
import FastifySensible from '@fastify/sensible';
import FastifyJWT from '@fastify/jwt';
import FastifyCookie from '@fastify/cookie';
import { envSchema } from '#config';
import { registerRoutes } from '#routes';
import { MESSAGES } from '#constants';
import { createBackup } from '#utils/backup';
import { initBookRepository } from '#repositories/books';
import { initItemsService } from '#services/items';
import mysqlPlugin from './db/mysql.js';
import drizzlePlugin from './db/drizzle.js';
import redisPlugin from './db/redis.js';

/**
 * Create Fastify instance with pino logger
 * Logger configuration will be adjusted after @fastify/env is loaded
 */
function createFastifyInstance() {
  const fastify = Fastify({
    logger: {
      level: 'info',
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    },
  });

  return fastify;
}

/**
 * Register all plugins for the Fastify application
 * @param {FastifyInstance} fastify - Fastify instance
 * @returns {Promise<void>}
 */
async function registerPlugins(fastify) {
  // 1. Register @fastify/env for environment variable validation
  // This makes validated env vars available in fastify.config
  await fastify.register(FastifyEnv, {
    schema: envSchema,
    dotenv: {
      path: '.env',
    },
  });

  // Register Redis before rate-limit and service initialization
  await fastify.register(redisPlugin);

  // Register MySQL pool plugin (requires env config)
  await fastify.register(mysqlPlugin);

  // Register Drizzle on top of the existing MySQL pool
  await fastify.register(drizzlePlugin);

  // Adjust logger level based on NODE_ENV
  if (fastify.config.NODE_ENV === 'production') {
    fastify.log.level = 'error';
  }

  // 2. Register @fastify/cors
  // Configuration depends on NODE_ENV:
  // - development: allow all origins ('*')
  // - production: allow only specific origin from CORS_ORIGIN env var
  await fastify.register(FastifyCors, {
    origin: fastify.config.NODE_ENV === 'production' ? fastify.config.CORS_ORIGIN : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
    credentials: fastify.config.NODE_ENV === 'production',
  });

  // 3. Register @fastify/helmet for security headers
  await fastify.register(FastifyHelmet, { global: true });

  // 4. Register @fastify/sensible for helpful reply methods
  // Methods like reply.notFound(), reply.badRequest(), etc.
  await fastify.register(FastifySensible);

  // 5. Register @fastify/cookie for cookie parsing and management
  await fastify.register(FastifyCookie);

  // 6. Register @fastify/jwt for JWT token handling
  // Uses a trusted callback to check Redis blacklist
  await fastify.register(FastifyJWT, {
    secret: fastify.config.JWT_SECRET,
    trusted: async (request) => {
      // Check if token is blacklisted in Redis
      if (request.headers.authorization) {
        const token = request.headers.authorization.replace('Bearer ', '');
        const isBlacklisted = await fastify.redis.get(`blacklist:${token}`);
        if (isBlacklisted) {
          return false;
        }
      }
      return true;
    },
  });

  // 7. Decorate fastify instance with validateAdminApiKey hook
  // This hook is used to protect admin endpoints
  fastify.decorate('validateAdminApiKey', validateAdminApiKey);
}

/**
 * Hook to validate ADMIN_API_KEY from x-api-key header
 * Returns 401 Unauthorized if key is missing or invalid
 * Used on protected endpoints like GET /health/details
 *
 * @param {FastifyRequest} request - Request object
 * @param {FastifyReply} reply - Reply object
 * @throws {Error} - Throws error with 401 status if validation fails
 */
async function validateAdminApiKey(request, reply) {
  const apiKey = request.headers['x-api-key'];

  if (!apiKey) {
    return reply.unauthorized(MESSAGES.UNAUTHORIZED);
  }

  if (apiKey !== request.server.config.ADMIN_API_KEY) {
    return reply.unauthorized(MESSAGES.UNAUTHORIZED);
  }
}

/**
 * Configure global error handler for centralized error logging and response formatting
 *
 * Distinguishes between:
 * - Validation errors (from JSON Schema, handled by Fastify)
 * - Custom errors thrown by controllers
 * - Unexpected errors
 *
 * @param {Error} error - Error object
 * @param {FastifyRequest} request - Request object
 * @param {FastifyReply} reply - Reply object
 */
function setupErrorHandler(fastify) {
  fastify.setErrorHandler((error, request, reply) => {
    // Log error with appropriate level
    if (error.statusCode >= 500) {
      fastify.log.error(
        {
          err: error,
          url: request.url,
          method: request.method,
        },
        'Unhandled error',
      );
    } else {
      fastify.log.warn(
        {
          statusCode: error.statusCode,
          url: request.url,
          method: request.method,
        },
        'Client error',
      );
    }

    // Handle validation errors from Fastify
    if (error.statusCode === 400 && error.validation) {
      return reply.badRequest({
        message: 'Validation failed',
        details: error.validation,
      });
    }

    // Default error response
    reply.statusCode = error.statusCode || 500;
    reply.send({
      error: error.message || MESSAGES.INTERNAL_ERROR,
      statusCode: error.statusCode || 500,
    });
  });
}

/**
 * Graceful shutdown handler
 * Closes Fastify server and exits process gracefully
 *
 * Features:
 * - 10 second timeout for server to close
 * - Force shutdown if timeout is exceeded
 * - Proper error handling and logging
 *
 * @param {FastifyInstance} fastify - Fastify instance
 * @param {string} signal - Signal name (SIGINT, SIGTERM, etc.)
 */
async function gracefulShutdown(fastify, signal) {
  fastify.log.info(`Received ${signal} signal. Starting graceful shutdown...`);

  // Timeout for forced shutdown (10 seconds)
  const forceShutdownTimeout = setTimeout(() => {
    fastify.log.error('Force shutdown: server did not close in time');
    process.exit(1);
  }, 10000);

  try {
    // Close HTTP server and fastify instance
    // The onClose hook registered below will be called
    await fastify.close();
    clearTimeout(forceShutdownTimeout);
    fastify.log.info('Server closed successfully. Exiting process.');
    process.exit(0);
  } catch (err) {
    clearTimeout(forceShutdownTimeout);
    fastify.log.error(err, 'Error during server shutdown');
    process.exit(1);
  }
}

/**
 * Register lifecycle hook for server close event
 * Logs when the server is shutting down gracefully
 *
 * @param {FastifyInstance} fastify - Fastify instance
 */
function setupLifecycleHooks(fastify) {
  // Replace server.close() with fastify.close() in gracefulShutdown function
  fastify.addHook('onClose', async () => {
    fastify.log.info('Server close hook: cleaning up resources...');
  });
}

/**
 * Setup process-level signal handlers
 *
 * SIGINT: Ctrl+C in terminal
 * SIGTERM: Kill signal from container orchestration or supervisor
 *
 * Both trigger graceful shutdown
 *
 * @param {FastifyInstance} fastify - Fastify instance
 */
function setupSignalHandlers(fastify) {
  process.on('SIGINT', () => gracefulShutdown(fastify, 'SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown(fastify, 'SIGTERM'));
}

/**
 * Setup global error handlers
 *
 * uncaughtException: Thrown from synchronous code that isn't caught
 *   - Typically indicates a programming error
 *   - After this, the process should be terminated
 *
 * unhandledRejection: Rejected Promise that has no .catch() handler
 *   - Can happen with async code that doesn't handle errors
 *   - After this, the process should be terminated
 *
 * These are different from setErrorHandler because:
 * - setErrorHandler: Handles errors from HTTP request handlers (application-level)
 * - uncaughtException / unhandledRejection: Handles errors that escape the application entirely (process-level)
 *
 * @param {FastifyInstance} fastify - Fastify instance
 */
function setupGlobalErrorHandlers(fastify) {
  process.on('uncaughtException', (error) => {
    fastify.log.error(error, 'Uncaught Exception - terminating process');
    gracefulShutdown(fastify, 'uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    fastify.log.error({ reason, promise }, 'Unhandled Rejection - terminating process');
    gracefulShutdown(fastify, 'unhandledRejection');
  });
}

/**
 * Main application startup
 */
async function start() {
  const fastify = createFastifyInstance();

  try {
    // Register plugins (must be done before routing)
    await registerPlugins(fastify);

    // Initialize repositories with DB connection
    initBookRepository(fastify.db);
    initItemsService({ redis: fastify.redis });

    // Create backup on startup
    try {
      await createBackup(fastify.db);
    } catch (error) {
      fastify.log.error(error, 'Backup creation failed - continuing anyway');
    }

    // Setup error handling
    setupErrorHandler(fastify);

    // Setup lifecycle hooks
    setupLifecycleHooks(fastify);

    // Register routes (depends on FastifySensible plugin)
    await fastify.register(registerRoutes);

    // Setup signal and error handlers (after fastify instance is configured)
    setupSignalHandlers(fastify);
    setupGlobalErrorHandlers(fastify);

    // Start server
    const PORT = parseInt(fastify.config.PORT, 10);
    const HOSTNAME = fastify.config.HOSTNAME;

    await fastify.listen({ port: PORT, host: HOSTNAME });

    fastify.log.info(`Environment: ${fastify.config.NODE_ENV}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

// Start the application
start();
