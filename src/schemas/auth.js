/**
 * JSON Schema definitions for Auth endpoints
 * Used by Fastify for automatic validation and serialization
 */

// Schema for user registration (POST /auth/register)
export const registerSchema = {
  tags: ['Authentication'],
  description: 'Register a new user',
  summary: 'User registration',
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: 'User email',
      },
      password: {
        type: 'string',
        minLength: 8,
        description: 'User password (minimum 8 characters)',
      },
    },
    additionalProperties: false,
  },
  response: {
    201: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        user: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            email: { type: 'string' },
          },
        },
      },
    },
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        message: { type: 'string' },
        details: { type: 'array' },
      },
    },
    409: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
      },
    },
  },
};

// Schema for user login (POST /auth/login)
export const loginSchema = {
  tags: ['Authentication'],
  description: 'Login user and get access token',
  summary: 'User login',
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: 'User email',
      },
      password: {
        type: 'string',
        description: 'User password',
      },
    },
    additionalProperties: false,
  },
  response: {
    200: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        user: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            email: { type: 'string' },
          },
        },
      },
    },
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        message: { type: 'string' },
        details: { type: 'array' },
      },
    },
    401: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
      },
    },
  },
};

// Schema for refresh token (POST /auth/refresh)
export const refreshSchema = {
  tags: ['Authentication'],
  description: 'Refresh access token using refresh token from cookies',
  summary: 'Refresh access token',
  response: {
    200: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
      },
    },
    401: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
      },
    },
  },
};

// Schema for logout (POST /auth/logout)
export const logoutSchema = {
  tags: ['Authentication'],
  description: 'Logout user and revoke access token',
  summary: 'User logout',
  security: [{ bearerAuth: [] }],
  response: {
    204: {
      type: 'null',
    },
    401: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
      },
    },
  },
};
