/**
 * Route definitions for Fastify application
 * All routes are registered with JSON Schema validation and response serialization
 */

import FastifyMultipart from '@fastify/multipart';
import FastifyStatic from '@fastify/static';
import { getHealth, getHealthDetails } from '#controllers/health';
import {
  getBooks,
  createBook,
  patchBook,
  deleteBookById,
  exportBooks,
  importBooks,
  uploadBookImage,
} from '#controllers/books';
import { getHealthSchema, getHealthDetailsSchema } from '#schemas/health';
import {
  getBooksSchema,
  createBookSchema,
  patchBookSchema,
  deleteBookSchema,
} from '#schemas/books';
import { UPLOADS_DIR } from '#utils/file';

/**
 * Register all routes with Fastify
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

  // GET /health - Public health check
  fastify.get('/health', { schema: getHealthSchema }, getHealth);

  // GET /health/details - Admin health check (requires API key)
  fastify.get(
    '/health/details',
    {
      schema: getHealthDetailsSchema,
      onRequest: [fastify.validateAdminApiKey],
    },
    getHealthDetails,
  );

  // GET /books - Get all books with optional author filter
  fastify.get('/books', { schema: getBooksSchema }, getBooks);

  // POST /books - Create a new book
  fastify.post('/books', { schema: createBookSchema }, createBook);

  // PATCH /books/:id - Update a book
  fastify.patch('/books/:id', { schema: patchBookSchema }, patchBook);

  // DELETE /books/:id - Delete a book
  fastify.delete('/books/:id', { schema: deleteBookSchema }, deleteBookById);

  // GET /items/export - Export all books as CSV
  fastify.get('/items/export', exportBooks);

  // POST /items/import - Import books from CSV or JSON file
  fastify.post('/items/import', importBooks);

  // POST /items/:id/image - Upload image for a book
  fastify.post('/items/:id/image', uploadBookImage);
}
