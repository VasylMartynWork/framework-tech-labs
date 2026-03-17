/**
 * Utility functions for logging
 */

/**
 * Format date for logging: DD.MM.YYYY HH:mm:ss
 * @param {Date} date - Date object to format
 * @returns {string} - Formatted date string
 */
function formatDate(date) {
  const pad = (num) => String(num).padStart(2, '0');

  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  return `${day}.${month}.${year} ${hours}:${minutes}:${seconds}`;
}

/**
 * Log message with timestamp and level
 * @param {string} level - Log level (INFO, ERROR, WARN, DEBUG)
 * @param {string} message - Message to log
 */
function log(level, message) {
  const timestamp = formatDate(new Date());
  console.log(`[${timestamp}] [${level}] ${message}`);
}

/**
 * Log request with timestamp and status code
 * @param {string} method - HTTP method
 * @param {string} url - Request URL
 * @param {number} statusCode - Response status code
 */
function logRequest(method, url, statusCode) {
  const timestamp = formatDate(new Date());
  const level = statusCode >= 400 ? 'ERROR' : 'INFO';
  console.log(`[${timestamp}] [${level}] - - > ${method} ${url} | Status: ${statusCode}`);
}

module.exports = {
  formatDate,
  log,
  logRequest,
};
