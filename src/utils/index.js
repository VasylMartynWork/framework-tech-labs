/**
 * Utility functions
 */

/**
 * Find next ID for a book by finding the max ID + 1
 * @param {Array} books - Array of books
 * @returns {number} - Next available ID
 */
function getNextId(books) {
  if (books.length === 0) return 1;
  return Math.max(...books.map((b) => b.id)) + 1;
}

/**
 * Parse URL and extract path and query parameters
 * @param {string} url - Request URL
 * @param {Object} headers - Request headers
 * @returns {Object} - Parsed URL object with pathname and searchParams
 */
function parseUrl(url, headers) {
  return new URL(url, `http://${headers.host}`);
}

/**
 * Parse request body as JSON
 * @param {IncomingMessage} req - Request object
 * @returns {Promise} - Promise resolving to parsed JSON
 */
function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let bodyData = '';

    req.on('data', (chunk) => {
      bodyData += chunk.toString();
    });

    req.on('end', () => {
      try {
        const data = bodyData ? JSON.parse(bodyData) : {};
        resolve(data);
      } catch {
        reject(new Error('Invalid JSON format'));
      }
    });

    req.on('error', reject);
  });
}

module.exports = {
  getNextId,
  parseUrl,
  parseRequestBody,
};
