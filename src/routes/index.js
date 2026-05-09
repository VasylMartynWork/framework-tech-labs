/**
 * Route definitions for Fastify application with API versioning
 * Routes are organized using /api/v1 and /api/v2 prefixes
 * All routes include JSON Schema validation and proper HTTP status codes
 */

import FastifyMultipart from '@fastify/multipart';
import FastifyStatic from '@fastify/static';
import FastifyWebsocket from '@fastify/websocket';
import FastifySwagger from '@fastify/swagger';
import FastifySwaggerUI from '@fastify/swagger-ui';
import FastifyRateLimit from '@fastify/rate-limit';
import { getHealth, getHealthDetails } from '#controllers/health';
import { downloadBackupByTimestamp } from '#controllers/backups';
import {
  getBooks,
  createBook,
  patchBook,
  deleteBookById,
  exportBooks,
  importBooks,
  uploadBookImage,
  getItemDetails,
} from '#controllers/books';
import {
  getItemsPaginated,
  getSharedReposV1,
  getSharedReposV2,
  streamItems,
} from '#controllers/items';
import { register, login, logout } from '#controllers/auth';
import { getHealthSchema, getHealthDetailsSchema } from '#schemas/health';
import {
  getBooksSchema,
  createBookSchema,
  patchBookSchema,
  deleteBookSchema,
  getItemDetailsSchema,
} from '#schemas/books';
import { registerSchema, loginSchema, logoutSchema } from '#schemas/auth';
import { UPLOADS_DIR } from '#utils/file';
import * as bookService from '#services/books';
import { appEvents } from '../events/bus.js';

/**
 * Register all plugins and routes with Fastify
 * @param {FastifyInstance} fastify - Fastify instance
 * @param {Object} _options - Options passed to the plugin
 * @returns {Promise<void>}
 */
export async function registerRoutes(fastify, _options) {
  // Register @fastify/multipart for file uploads (5MB limit)
  await fastify.register(FastifyMultipart, {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB
    },
  });

  // Register @fastify/static for serving uploaded files
  await fastify.register(FastifyStatic, {
    root: UPLOADS_DIR,
    prefix: '/uploads/',
  });

  // Register @fastify/websocket for event notifications
  await fastify.register(FastifyWebsocket);

  // Register @fastify/rate-limit
  await fastify.register(FastifyRateLimit, {
    max: 100,
    timeWindow: '1 minute',
    cache: 10000,
    allowList: ['127.0.0.1'],
    redis: fastify.redis,
  });

  // Register @fastify/swagger for OpenAPI documentation
  await fastify.register(FastifySwagger, {
    swagger: {
      info: {
        title: 'Framework Tech Books API',
        version: '2.0.0',
      },
      host: `localhost:${fastify.config.PORT || 3000}`,
      schemes: ['http', 'https'],
      consumes: ['application/json'],
      produces: ['application/json'],
      tags: [
        {
          name: 'auth',
          description: 'Authentication endpoints - register, login, logout',
        },
      ],
    },
  });

  // Register @fastify/swagger-ui
  await fastify.register(FastifySwaggerUI, {
    routePrefix: '/docs',
  });

  // Register v1 routes under /api/v1 prefix
  await fastify.register(registerV1Routes, { prefix: '/api/v1' });

  // Register v2 routes under /api/v2 prefix
  await fastify.register(registerV2Routes, { prefix: '/api/v2' });
}

/**
 * Hook to check if user is authenticated via session
 * Returns 401 Unauthorized if user is not logged in
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 */
async function validateSession(request, reply) {
  if (!request.session.userId) {
    return reply.status(401).send({
      message: 'Unauthorized. Please login first.',
    });
  }
}

/**
 * Register v1 API routes
 * @param {FastifyInstance} fastify
 * @param {Object} _options
 */
async function registerV1Routes(fastify, _options) {
  const wsClients = new Set();

  const broadcast = (payload) => {
    const message = JSON.stringify(payload);
    for (const socket of wsClients) {
      if (socket.readyState === 1) {
        socket.send(message);
      }
    }
  };

  const onCreated = (data) => broadcast({ event: 'created', data });
  const onUpdated = (data) => broadcast({ event: 'updated', data });
  const onDeleted = ({ id }) => broadcast({ event: 'deleted', id });

  appEvents.on('created', onCreated);
  appEvents.on('updated', onUpdated);
  appEvents.on('deleted', onDeleted);

  fastify.addHook('onClose', async () => {
    appEvents.off('created', onCreated);
    appEvents.off('updated', onUpdated);
    appEvents.off('deleted', onDeleted);

    for (const socket of wsClients) {
      try {
        socket.close();
      } catch {
        // Ignore close errors during shutdown
      }
    }
  });

  // Auth endpoints
  fastify.post('/auth/register', { schema: registerSchema }, register);
  fastify.post('/auth/login', { schema: loginSchema }, login);
  fastify.post('/auth/logout', { schema: logoutSchema }, logout);

  // Health checks
  fastify.get('/health', { schema: getHealthSchema }, getHealth);
  fastify.get(
    '/health/details',
    {
      schema: getHealthDetailsSchema,
      onRequest: [fastify.validateAdminApiKey],
    },
    getHealthDetails,
  );

  // Items endpoints
  fastify.get('/items', { schema: getBooksSchema }, getBooks);
  fastify.post('/items', { schema: createBookSchema, onRequest: [validateSession] }, createBook);
  fastify.patch('/items/:id', { schema: patchBookSchema, onRequest: [validateSession] }, patchBook);
  fastify.delete(
    '/items/:id',
    { schema: deleteBookSchema, onRequest: [validateSession] },
    deleteBookById,
  );

  // Item details with external service integration
  fastify.get('/items/:id/details', { schema: getItemDetailsSchema }, getItemDetails);

  // Import/Export endpoints
  fastify.get('/items/export', exportBooks);
  fastify.get('/items/stream', streamItems);
  fastify.post('/items/import', { onRequest: [validateSession] }, importBooks);
  fastify.post('/items/:id/image', { onRequest: [validateSession] }, uploadBookImage);

  fastify.get(
    '/backups/:timestamp',
    {
      onRequest: [fastify.validateAdminApiKey],
    },
    downloadBackupByTimestamp,
  );

  fastify.get('/items/ws', { websocket: true }, async (socket, request) => {
    wsClients.add(socket);

    try {
      const books = await bookService.getAllBooks();
      socket.send(
        JSON.stringify({
          event: 'snapshot',
          data: books,
        }),
      );
    } catch (error) {
      request.log.error(error, 'Failed to send initial websocket snapshot');
    }

    socket.on('close', () => {
      wsClients.delete(socket);
    });
  });

  // GitHub analytics endpoints
  fastify.get('/github/shared-repos', getSharedReposV1);
}

/**
 * Register v2 API routes
 * @param {FastifyInstance} fastify
 * @param {Object} _options
 */
async function registerV2Routes(fastify, _options) {
  // Health checks (mirrored from v1)
  fastify.get('/health', { schema: getHealthSchema }, getHealth);
  fastify.get(
    '/health/details',
    {
      schema: getHealthDetailsSchema,
      onRequest: [fastify.validateAdminApiKey],
    },
    getHealthDetails,
  );

  // Items with pagination
  fastify.get('/items', getItemsPaginated);

  // GitHub analytics with GraphQL support
  fastify.get('/github/shared-repos', getSharedReposV2);
}
