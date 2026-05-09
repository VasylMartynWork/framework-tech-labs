/**
 * Authentication Schemas for JSON Schema Validation
 * Used by Fastify for request validation
 */

export const registerSchema = {
  description: 'User registration endpoint',
  tags: ['auth'],
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: 'User email address',
      },
      password: {
        type: 'string',
        minLength: 6,
        description: 'User password (minimum 6 characters)',
      },
    },
  },
  response: {
    201: {
      description: 'User registered successfully',
      type: 'object',
      properties: {
        id: {
          type: 'number',
          description: 'User ID',
        },
        email: {
          type: 'string',
          description: 'User email',
        },
      },
    },
    400: {
      description: 'Invalid request or email already exists',
      type: 'object',
      properties: {
        message: { type: 'string' },
        details: { type: 'array' },
      },
    },
    500: {
      description: 'Server error',
      type: 'object',
      properties: {
        error: { type: 'string' },
        statusCode: { type: 'number' },
      },
    },
  },
};

export const loginSchema = {
  description: 'User login endpoint',
  tags: ['auth'],
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: 'User email address',
      },
      password: {
        type: 'string',
        minLength: 6,
        description: 'User password',
      },
    },
  },
  response: {
    200: {
      description: 'User logged in successfully',
      type: 'object',
      properties: {
        id: {
          type: 'number',
          description: 'User ID',
        },
        email: {
          type: 'string',
          description: 'User email',
        },
      },
    },
    400: {
      description: 'Invalid credentials',
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
    500: {
      description: 'Server error',
      type: 'object',
      properties: {
        error: { type: 'string' },
        statusCode: { type: 'number' },
      },
    },
  },
};

export const logoutSchema = {
  description: 'User logout endpoint',
  tags: ['auth'],
  response: {
    204: {
      description: 'User logged out successfully',
    },
    500: {
      description: 'Server error',
      type: 'object',
      properties: {
        error: { type: 'string' },
        statusCode: { type: 'number' },
      },
    },
  },
};

/**
 * Swagger tag for authentication endpoints
 */
export const authTag = {
  name: 'auth',
  description: 'Authentication endpoints - register, login, logout',
};
