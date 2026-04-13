/**
 * Route definitions for Fastify application with API versioning
 * Routes are organized using /api/v1 and /api/v2 prefixes
 * All routes include JSON Schema validation and proper HTTP status codes
 */

import FastifyMultipart from '@fastify/multipart';
import FastifyStatic from '@fastify/static';
import FastifySwagger from '@fastify/swagger';
import FastifySwaggerUI from '@fastify/swagger-ui';
import FastifyRateLimit from '@fastify/rate-limit';
import { getHealth, getHealthDetails } from '#controllers/health';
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
import { getItemsPaginated, getSharedReposV1, getSharedReposV2 } from '#controllers/items';
import { getHealthSchema, getHealthDetailsSchema } from '#schemas/health';
import {
  getBooksSchema,
  createBookSchema,
  patchBookSchema,
  deleteBookSchema,
  getItemDetailsSchema,
} from '#schemas/books';
import { UPLOADS_DIR } from '#utils/file';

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

  // Register @fastify/rate-limit
  await fastify.register(FastifyRateLimit, {
    max: 100,
    timeWindow: '1 minute',
    cache: 10000,
    allowList: ['127.0.0.1'],
    redis: false,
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
 * Register v1 API routes
 * @param {FastifyInstance} fastify
 * @param {Object} _options
 */
async function registerV1Routes(fastify, _options) {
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
  fastify.post('/items', { schema: createBookSchema }, createBook);
  fastify.patch('/items/:id', { schema: patchBookSchema }, patchBook);
  fastify.delete('/items/:id', { schema: deleteBookSchema }, deleteBookById);

  // Item details with external service integration
  fastify.get('/items/:id/details', { schema: getItemDetailsSchema }, getItemDetails);

  // Import/Export endpoints
  fastify.get('/items/export', exportBooks);
  fastify.post('/items/import', importBooks);
  fastify.post('/items/:id/image', uploadBookImage);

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
