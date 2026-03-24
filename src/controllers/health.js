/**
 * Health check controller for Fastify
 */

/**
 * GET /health - Public health check endpoint
 * @param {FastifyRequest} _request - Request object
 * @param {FastifyReply} reply - Reply object
 * @returns {void}
 */
export async function getHealth(_request, reply) {
  return reply.send({
    status: 'ok',
  });
}

/**
 * GET /health/details - Admin health check with detailed server info
 * Requires valid ADMIN_API_KEY in x-api-key header
 * @param {FastifyRequest} request - Request object
 * @param {FastifyReply} reply - Reply object
 * @returns {void}
 */
export async function getHealthDetails(request, reply) {
  const healthData = {
    status: 'ok',
    pid: process.pid,
    nodeVersion: process.version,
    platform: process.platform,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
  };

  return reply.send(healthData);
}
