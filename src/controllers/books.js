/**
 * Books Controller
 * Handles HTTP request/response for book operations
 * Delegates business logic to service layer
 * Uses Fastify's native JSON Schema validation
 */

import * as bookService from '#services/books';
import { MESSAGES } from '#constants';

/**
 * GET /books - Get all books with optional author filter
 * Query validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated querystring
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function getBooks(request, reply) {
  try {
    const books = await bookService.getAllBooks({
      author: request.query.author,
    });

    return reply.send({
      total: books.length,
      books,
    });
  } catch (error) {
    request.server.log.error(error, 'Error fetching books');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * POST /books - Create a new book
 * Body validation done by Fastify using JSON Schema
 * Delegates to service for business logic and validation
 * @param {FastifyRequest} request - Request with validated body
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function createBook(request, reply) {
  try {
    const newBook = await bookService.createBook(request.body);

    return reply.code(201).send({
      message: MESSAGES.BOOK_ADDED,
      book: newBook,
    });
  } catch (error) {
    request.server.log.warn({ error: error.message }, 'Validation error');
    return reply.badRequest({
      error: error.message || MESSAGES.INVALID_REQUEST,
    });
  }
}

/**
 * PATCH /books/:id - Update a book by ID
 * Params and body validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated params and body
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function patchBook(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);

    const updatedBook = await bookService.updateBook(id, request.body);

    if (!updatedBook) {
      return reply.notFound(MESSAGES.BOOK_NOT_FOUND);
    }

    return reply.send({
      message: MESSAGES.BOOK_UPDATED,
      book: updatedBook,
    });
  } catch (error) {
    request.server.log.warn({ error: error.message }, 'Validation error');
    return reply.badRequest({
      error: error.message || MESSAGES.INVALID_REQUEST,
    });
  }
}

/**
 * DELETE /books/:id - Delete a book by ID
 * Params validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated params
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function deleteBookById(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);
    const deleted = await bookService.deleteBook(id);

    if (!deleted) {
      return reply.notFound(MESSAGES.BOOK_NOT_FOUND);
    }

    return reply.send({
      message: MESSAGES.BOOK_REMOVED,
    });
  } catch (error) {
    request.server.log.error(error, 'Error deleting book');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}
