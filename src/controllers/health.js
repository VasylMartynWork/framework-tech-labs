/**
 * Health check controller
 */

const { HTTP_STATUS_CODES } = require('#constants');

/**
 * Get health status endpoint
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
function getHealth(res) {
  const healthData = {
    pid: process.pid,
    nodeVersion: process.version,
    platform: process.platform,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
  };

  res.statusCode = HTTP_STATUS_CODES.OK;
  res.end(JSON.stringify(healthData, null, 2));
}

module.exports = {
  getHealth,
};
