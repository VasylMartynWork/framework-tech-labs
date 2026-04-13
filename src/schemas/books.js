/**
 * JSON Schema definitions for Books endpoints
 * Used by Fastify for automatic validation and serialization
 */

// Schema for creating a book (POST /books)
export const createBookSchema = {
  body: {
    type: 'object',
    required: ['title', 'author'],
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 255,
        description: 'Book title',
      },
      author: {
        type: 'string',
        minLength: 1,
        maxLength: 255,
        description: 'Book author',
      },
      year: {
        type: 'integer',
        minimum: 1000,
        maximum: 2100,
        description: 'Publication year (optional)',
      },
      genreId: {
        type: 'integer',
        minimum: 1,
        description: 'Genre ID from external service (optional)',
      },
    },
    additionalProperties: false,
  },
  response: {
    201: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        book: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            author: { type: 'string' },
            year: { type: 'integer' },
            genre: { type: 'string' },
            image: { type: ['string', 'null'] },
          },
        },
      },
    },
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        code: { type: 'string' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
};

// Schema for getting books (GET /books)
export const getBooksSchema = {
  querystring: {
    type: 'object',
    properties: {
      author: {
        type: 'string',
        description: 'Filter books by author name (case-insensitive)',
      },
    },
    additionalProperties: false,
  },
  response: {
    200: {
      type: 'object',
      properties: {
        total: { type: 'integer' },
        books: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              title: { type: 'string' },
              author: { type: 'string' },
              year: { type: 'integer' },
              genre: { type: 'string' },
              image: { type: ['string', 'null'] },
            },
          },
        },
      },
    },
  },
};

// Schema for updating a book (PATCH /books/:id)
export const patchBookSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: {
        type: 'string',
        pattern: '^[0-9]+$',
        description: 'Book ID (must be an integer)',
      },
    },
  },
  body: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 255,
        description: 'Book title (optional)',
      },
      author: {
        type: 'string',
        minLength: 1,
        maxLength: 255,
        description: 'Book author (optional)',
      },
      year: {
        type: 'integer',
        minimum: 1000,
        maximum: 2100,
        description: 'Publication year (optional)',
      },
      genreId: {
        type: 'integer',
        minimum: 1,
        description: 'Genre ID from external service (optional)',
      },
    },
    additionalProperties: false,
  },
  response: {
    200: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        book: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            title: { type: 'string' },
            author: { type: 'string' },
            year: { type: 'integer' },
            genre: { type: 'string' },
            image: { type: ['string', 'null'] },
          },
        },
      },
    },
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
    404: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
};

// Schema for deleting a book (DELETE /books/:id)
export const deleteBookSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: {
        type: 'string',
        pattern: '^[0-9]+$',
        description: 'Book ID (must be an integer)',
      },
    },
  },
  response: {
    200: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
    404: {
      type: 'object',
      properties: {
        statusCode: { type: 'integer' },
        error: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
};

// Schema for getting item details (GET /items/:id/details)
export const getItemDetailsSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: {
        type: 'string',
        pattern: '^[0-9]+$',
        description: 'Item ID (must be an integer)',
      },
    },
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        title: { type: 'string' },
        author: { type: 'string' },
        year: { type: 'integer' },
        genre: {
          type: ['string', 'null'],
          description: 'Genre name fetched from external service',
        },
        image: { type: ['string', 'null'] },
      },
    },
    404: {
      type: 'object',
      properties: {
        error: { type: 'string' },
      },
    },
    500: {
      type: 'object',
      properties: {
        error: { type: 'string' },
      },
    },
  },
};
