/**
 * Main server application file
 */

const { createServer } = require('node:http');
const config = require('#config');
const { router } = require('#routes');
const { log } = require('#utils/logger');

// Create HTTP server
const server = createServer(router);

/**
 * Graceful shutdown handler
 * @param {string} signal - Signal name (SIGINT, SIGTERM, etc.)
 */
function gracefulShutdown(signal) {
  log('INFO', `Received ${signal} signal. Starting graceful shutdown...`);

  // Timeout for forced shutdown (10 seconds)
  const forceShutdownTimeout = setTimeout(() => {
    log('ERROR', 'Force shutdown: server did not close in time');
    process.exit(1);
  }, 10000);

  // Close HTTP server
  server.close((err) => {
    clearTimeout(forceShutdownTimeout);

    if (err) {
      log('ERROR', `Error during server shutdown: ${err.message}`);
      process.exit(1);
    } else {
      log('INFO', 'Server closed successfully. Exiting process.');
      process.exit(0);
    }
  });
}

// Handle SIGINT and SIGTERM signals
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Global error handlers
process.on('uncaughtException', (error) => {
  log('ERROR', `Uncaught Exception: ${error.message}`);
  log('ERROR', error.stack);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  log('ERROR', `Unhandled Rejection at: ${promise}, reason: ${reason}`);
  gracefulShutdown('unhandledRejection');
});

// Start server
server.listen(config.PORT, config.HOSTNAME, () => {
  log('INFO', `Book Catalog API running at http://${config.HOSTNAME}:${config.PORT}/`);
  log('INFO', `Environment: ${config.NODE_ENV}`);
  log('INFO', 'Available endpoints: GET/POST /books, PATCH/DELETE /books/:id, GET /health');
});
