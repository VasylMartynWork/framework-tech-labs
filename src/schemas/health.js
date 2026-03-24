/**
 * JSON Schema definitions for Health endpoints
 */

export const getHealthSchema = {
  response: {
    200: {
      type: 'object',
      properties: {
        status: { type: 'string' },
      },
    },
  },
};

export const getHealthDetailsSchema = {
  response: {
    200: {
      type: 'object',
      properties: {
        status: { type: 'string' },
        pid: { type: 'integer' },
        nodeVersion: { type: 'string' },
        platform: { type: 'string' },
        uptime: { type: 'number' },
        memoryUsage: {
          type: 'object',
          properties: {
            rss: { type: 'integer' },
            heapTotal: { type: 'integer' },
            heapUsed: { type: 'integer' },
            external: { type: 'integer' },
            arrayBuffers: { type: 'integer' },
          },
        },
      },
    },
    401: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
};
