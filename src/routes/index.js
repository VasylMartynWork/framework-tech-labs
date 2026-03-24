/**
 * Route definitions for Fastify application
 * All routes are registered with JSON Schema validation and response serialization
 */

import { getHealth, getHealthDetails } from '#controllers/health';
import { getBooks, createBook, patchBook, deleteBookById } from '#controllers/books';
import {
  getHealthSchema,
  getHealthDetailsSchema,
} from '#schemas/health';
import {
  getBooksSchema,
  createBookSchema,
  patchBookSchema,
  deleteBookSchema,
} from '#schemas/books';

/**
 * Register all routes with Fastify
 * @param {FastifyInstance} fastify - Fastify instance
 * @param {Object} _options - Options passed to the plugin
 * @returns {Promise<void>}
 */
export async function registerRoutes(fastify, _options) {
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
}
