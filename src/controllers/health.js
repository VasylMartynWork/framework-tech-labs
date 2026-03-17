/**
 * Health check controller
 */

import { HTTP_STATUS_CODES } from '#constants';

/**
 * Get health status endpoint
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
export function getHealth(res) {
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
