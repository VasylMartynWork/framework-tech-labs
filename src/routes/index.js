/**
 * Routes handler
 */

const { getHealth } = require('#controllers/health');
const { getBooks, createBook, patchBook, deleteBookById } = require('#controllers/books');
const { parseUrl, parseRequestBody } = require('#utils');
const { logRequest } = require('#utils/logger');
const { HTTP_STATUS_CODES, MESSAGES } = require('#constants');

/**
 * Handle incoming HTTP requests and route to appropriate controllers
 * @param {IncomingMessage} req - Request object
 * @param {OutgoingMessage} res - Response object
 * @returns {Promise<void>}
 */
async function router(req, res) {
  const method = req.method;
  const parsedUrl = parseUrl(req.url, req.headers);
  const pathname = parsedUrl.pathname;
  const queryParams = Object.fromEntries(parsedUrl.searchParams);

  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  // Wrap res.end to log requests
  const originalEnd = res.end;
  res.end = function (...args) {
    logRequest(method, pathname, res.statusCode);
    return originalEnd.apply(res, args);
  };

  try {
    // GET /health - Health check
    if (method === 'GET' && pathname === '/health') {
      getHealth(res);
      return;
    }

    // GET /books - Get all books with optional author filter
    if (method === 'GET' && pathname === '/books') {
      getBooks(queryParams, res);
      return;
    }

    // POST /books - Create new book
    if (method === 'POST' && pathname === '/books') {
      const bodyData = await parseRequestBody(req);
      createBook(bodyData, res);
      return;
    }

    // PATCH /books/:id - Update book
    if (method === 'PATCH' && pathname.startsWith('/books/')) {
      const bookId = pathname.split('/')[2];
      const bodyData = await parseRequestBody(req);
      patchBook(bookId, bodyData, res);
      return;
    }

    // DELETE /books/:id - Delete book
    if (method === 'DELETE' && pathname.startsWith('/books/')) {
      const bookId = pathname.split('/')[2];
      deleteBookById(bookId, res);
      return;
    }

    // 404 - Route not found
    res.statusCode = HTTP_STATUS_CODES.NOT_FOUND;
    res.end(JSON.stringify({ error: MESSAGES.ENDPOINT_NOT_FOUND }));
  } catch (error) {
    if (error.message === 'Invalid JSON format') {
      res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
      res.end(JSON.stringify({ error: MESSAGES.INVALID_JSON }));
    } else {
      res.statusCode = HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR;
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }
}

module.exports = {
  router,
};
