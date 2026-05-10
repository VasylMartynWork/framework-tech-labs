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

function createFastifyInstance({ logger = true } = {}) {
  return Fastify({
    logger: logger
      ? {
          level: 'info',
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          },
        }
      : false,
  });
}

async function registerPlugins(fastify, { envFilePath = '.env' } = {}) {
  const envOptions = { schema: envSchema };
  if (envFilePath) {
    envOptions.dotenv = { path: envFilePath };
  }

  await fastify.register(FastifyEnv, envOptions);
  await fastify.register(redisPlugin);
  await fastify.register(mysqlPlugin);
  await fastify.register(drizzlePlugin);

  if (fastify.config.NODE_ENV === 'production') {
    fastify.log.level = 'error';
  }

  await fastify.register(FastifyCors, {
    origin: fastify.config.NODE_ENV === 'production' ? fastify.config.CORS_ORIGIN : '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
    credentials: fastify.config.NODE_ENV === 'production',
  });
  await fastify.register(FastifyHelmet, { global: true });
  await fastify.register(FastifySensible);
  await fastify.register(FastifyCookie);
  await fastify.register(FastifyJWT, {
    secret: fastify.config.JWT_SECRET,
    trusted: async (request) => {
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

  fastify.decorate('validateAdminApiKey', validateAdminApiKey);
}

async function validateAdminApiKey(request, reply) {
  const apiKey = request.headers['x-api-key'];

  if (!apiKey) {
    return reply.unauthorized(MESSAGES.UNAUTHORIZED);
  }

  if (apiKey !== request.server.config.ADMIN_API_KEY) {
    return reply.unauthorized(MESSAGES.UNAUTHORIZED);
  }
}

function setupErrorHandler(fastify) {
  fastify.setErrorHandler((error, request, reply) => {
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

    if (error.statusCode === 400 && error.validation) {
      return reply.badRequest({
        message: 'Validation failed',
        details: error.validation,
      });
    }

    reply.statusCode = error.statusCode || 500;
    reply.send({
      error: error.message || MESSAGES.INTERNAL_ERROR,
      statusCode: error.statusCode || 500,
    });
  });
}

async function gracefulShutdown(fastify, signal) {
  fastify.log.info(`Received ${signal} signal. Starting graceful shutdown...`);

  const forceShutdownTimeout = setTimeout(() => {
    fastify.log.error('Force shutdown: server did not close in time');
    process.exit(1);
  }, 10000);

  try {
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

function setupLifecycleHooks(fastify) {
  fastify.addHook('onClose', async () => {
    fastify.log.info('Server close hook: cleaning up resources...');
  });
}

function setupSignalHandlers(fastify) {
  process.on('SIGINT', () => gracefulShutdown(fastify, 'SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown(fastify, 'SIGTERM'));
}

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

export async function buildApp({
  envFilePath = '.env',
  runStartupBackup = true,
  setupProcessHandlers = false,
  logger = true,
} = {}) {
  const fastify = createFastifyInstance({ logger });

  await registerPlugins(fastify, { envFilePath });

  initBookRepository(fastify.db);
  initItemsService({ redis: fastify.redis });

  if (runStartupBackup) {
    try {
      await createBackup(fastify.db);
    } catch (error) {
      fastify.log.error(error, 'Backup creation failed - continuing anyway');
    }
  }

  setupErrorHandler(fastify);
  setupLifecycleHooks(fastify);
  await fastify.register(registerRoutes);

  if (setupProcessHandlers) {
    setupSignalHandlers(fastify);
    setupGlobalErrorHandlers(fastify);
  }

  return fastify;
}

export async function startServer() {
  const fastify = await buildApp({ setupProcessHandlers: true });
  const port = Number.parseInt(fastify.config.PORT, 10);

  await fastify.listen({
    port,
    host: fastify.config.HOSTNAME,
  });

  fastify.log.info(`Environment: ${fastify.config.NODE_ENV}`);
}
