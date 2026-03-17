/**
 * JSON Schemas for data validation using AJV
 */

const bookSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      minLength: 1,
      description: 'Book title',
    },
    author: {
      type: 'string',
      minLength: 1,
      description: 'Book author',
    },
    year: {
      type: 'integer',
      minimum: 1000,
      maximum: 2100,
      description: 'Publication year',
    },
  },
  required: ['title', 'author'],
  additionalProperties: false,
};

const booksPatchSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      minLength: 1,
    },
    author: {
      type: 'string',
      minLength: 1,
    },
    year: {
      type: 'integer',
      minimum: 1000,
      maximum: 2100,
    },
  },
  additionalProperties: false,
};

const querySchema = {
  type: 'object',
  properties: {
    author: {
      type: 'string',
      description: 'Author name to filter by',
    },
  },
  additionalProperties: false,
};

const bookIdParamSchema = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      pattern: '^[0-9]+$',
      description: 'Book ID as positive integer',
    },
  },
  required: ['id'],
  additionalProperties: false,
};

const configSchema = {
  type: 'object',
  properties: {
    PORT: {
      type: 'integer',
      minimum: 1,
      maximum: 65535,
    },
    HOSTNAME: {
      type: 'string',
      minLength: 1,
    },
    NODE_ENV: {
      type: 'string',
      enum: ['development', 'production'],
    },
  },
  required: ['PORT', 'HOSTNAME', 'NODE_ENV'],
  additionalProperties: false,
};

module.exports = {
  bookSchema,
  booksPatchSchema,
  querySchema,
  bookIdParamSchema,
  configSchema,
};
