/**
 * Application constants
 */

export const HTTP_STATUS_CODES = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
};

export const MESSAGES = {
  BOOK_ADDED: 'Book added successfully',
  BOOK_UPDATED: 'Book updated successfully',
  BOOK_REMOVED: 'Book removed from catalog',
  BOOK_NOT_FOUND: 'Book not found in catalog',
  BOOK_NOT_FOUND_DELETE: 'Book not found',
  INVALID_JSON: 'Invalid JSON format',
  ENDPOINT_NOT_FOUND: 'Endpoint not found',
};

export const ROUTES = {
  HEALTH: '/health',
  BOOKS: '/books',
  BOOKS_BY_ID: '/books/:id',
};

export const LOG_LEVELS = {
  INFO: 'INFO',
  ERROR: 'ERROR',
  WARN: 'WARN',
  DEBUG: 'DEBUG',
};
