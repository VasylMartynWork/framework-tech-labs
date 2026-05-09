/**
 * Application constants
 */

export const HTTP_STATUS_CODES = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
};

export const MESSAGES = {
  BOOK_ADDED: 'Book added successfully',
  BOOK_UPDATED: 'Book updated successfully',
  BOOK_REMOVED: 'Book removed from catalog',
  BOOK_NOT_FOUND: 'Book not found in catalog',
  INVALID_JSON: 'Invalid JSON format',
  ENDPOINT_NOT_FOUND: 'Endpoint not found',
  INVALID_REQUEST: 'Invalid request',
  UNAUTHORIZED: 'Unauthorized: Invalid or missing API key',
  INTERNAL_ERROR: 'Internal server error',
};

export const REDIS_KEYS = {
  REFERENCE_GENRES_PREFIX: 'cache:reference:genres',
  ITEMS_V2_PREFIX: 'cache:items:v2',
  ITEMS_V2_PATTERN: 'cache:items:v2:*',
};

export const REDIS_TTLS = {
  REFERENCE_GENRES_SECONDS: 120,
  ITEMS_V2_SECONDS: 24 * 60 * 60,
};

export function getReferenceGenresCacheKey(url) {
  return `${REDIS_KEYS.REFERENCE_GENRES_PREFIX}:${url.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

export function getItemsV2CacheKey(page, limit) {
  return `${REDIS_KEYS.ITEMS_V2_PREFIX}:page:${page}:limit:${limit}`;
}

export const ROUTES = {
  HEALTH: '/health',
  HEALTH_DETAILS: '/health/details',
  BOOKS: '/books',
  BOOKS_BY_ID: '/books/:id',
};

export const LOG_LEVELS = {
  INFO: 'INFO',
  ERROR: 'ERROR',
  WARN: 'WARN',
  DEBUG: 'DEBUG',
};
