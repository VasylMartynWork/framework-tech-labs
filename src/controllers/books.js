/**
 * Books Controller
 * Handles HTTP request/response for book operations
 * Delegates business logic to service layer
 * Uses Fastify's native JSON Schema validation
 */

import * as bookService from '#services/books';
import { MESSAGES } from '#constants';
import { parseFromCsv, validateImportRecord } from '#utils/csv';
import { buildImageUrl } from '#utils/file';
import * as itemService from '#services/items';
import { Readable, PassThrough } from 'stream';
import { pipeline } from 'stream/promises';
import { stringify as createCsvStringifier } from 'csv-stringify';
import { BookAgeTransform } from '../transforms/book-age.transform.js';
import { BooksExportTransform } from '../transforms/books-export.transform.js';
import { appEvents } from '../events/bus.js';

/**
 * GET /books - Get all books with optional author filter
 * Query validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated querystring
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function getBooks(request, reply) {
  try {
    const books = await bookService.getAllBooks({
      author: request.query.author,
    });

    // Convert image paths to full URLs
    const booksWithUrls = books.map((book) => ({
      ...book,
      image: buildImageUrl(book.image, request),
    }));

    return reply.send({
      total: booksWithUrls.length,
      books: booksWithUrls,
    });
  } catch (error) {
    request.server.log.error(error, 'Error fetching books');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * POST /books - Create a new book
 * Body validation done by Fastify using JSON Schema
 * Delegates to service for business logic and validation
 * @param {FastifyRequest} request - Request with validated body
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function createBook(request, reply) {
  try {
    const newBook = await bookService.createBook(request.body);

    appEvents.emit('created', newBook);
    await itemService.invalidateItemsCache();

    return reply.code(201).send({
      message: MESSAGES.BOOK_ADDED,
      book: {
        ...newBook,
        image: buildImageUrl(newBook.image, request),
      },
    });
  } catch (error) {
    request.server.log.warn({ error: error.message }, 'Validation error');
    return reply.badRequest({
      error: error.message || MESSAGES.INVALID_REQUEST,
    });
  }
}

/**
 * PATCH /books/:id - Update a book by ID
 * Params and body validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated params and body
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function patchBook(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);

    const updatedBook = await bookService.updateBook(id, request.body);

    if (!updatedBook) {
      return reply.notFound(MESSAGES.BOOK_NOT_FOUND);
    }

    appEvents.emit('updated', updatedBook);
    await itemService.invalidateItemsCache();

    return reply.send({
      message: MESSAGES.BOOK_UPDATED,
      book: {
        ...updatedBook,
        image: buildImageUrl(updatedBook.image, request),
      },
    });
  } catch (error) {
    request.server.log.warn({ error: error.message }, 'Validation error');
    return reply.badRequest({
      error: error.message || MESSAGES.INVALID_REQUEST,
    });
  }
}

/**
 * DELETE /books/:id - Delete a book by ID
 * Params validation done by Fastify using JSON Schema
 * Delegates to service for business logic
 * @param {FastifyRequest} request - Request with validated params
 * @param {FastifyReply} reply - Reply object with helper methods
 * @returns {Promise<void>}
 */
export async function deleteBookById(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);
    const deleted = await bookService.deleteBook(id);

    if (!deleted) {
      return reply.notFound(MESSAGES.BOOK_NOT_FOUND);
    }

    appEvents.emit('deleted', { id });
    await itemService.invalidateItemsCache();

    return reply.send({
      message: MESSAGES.BOOK_REMOVED,
    });
  } catch (error) {
    request.server.log.error(error, 'Error deleting book');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * GET /items/export - Export all books as CSV
 * Returns CSV with all book records
 * Image paths are converted to full URLs
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function exportBooks(request, reply) {
  try {
    const shouldTransform = request.query?.transform === 'true';
    const columns = shouldTransform
      ? ['id', 'title', 'author', 'year', 'genre', 'image', 'age']
      : ['id', 'title', 'author', 'year', 'genre', 'image'];

    const source = Readable.from(bookService.streamBooks());
    const output = new PassThrough();
    const exportTransform = new BooksExportTransform({ request });
    const csvStringifier = createCsvStringifier({
      header: true,
      columns,
    });

    const pipelineStages = [source, exportTransform];
    if (shouldTransform) {
      pipelineStages.push(new BookAgeTransform());
    }
    pipelineStages.push(csvStringifier, output);

    pipeline(...pipelineStages).catch((error) => {
      request.server.log.error(error, 'Error exporting books stream');
      output.destroy(error);
    });

    reply.headers({
      'Content-Disposition': 'attachment; filename="items.csv"',
      'Content-Type': 'text/csv; charset=utf-8',
    });

    return reply.send(output);
  } catch (error) {
    request.server.log.error(error, 'Error exporting books');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * POST /items/import - Import books from CSV or JSON file
 * Validates each record before saving
 * Returns report with imported/rejected counts
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function importBooks(request, reply) {
  try {
    const data = await request.file();

    if (!data) {
      return reply.badRequest({
        error: 'No file provided',
      });
    }

    const fileContent = await data.toBuffer();
    const fileString = fileContent.toString('utf-8');
    const fileName = data.filename.toLowerCase();

    const importedIds = [];
    const rejectedRecords = [];
    let records = [];

    // Parse based on file type
    if (fileName.endsWith('.csv')) {
      records = parseFromCsv(fileString, ['title', 'author', 'year', 'genre']);
    } else if (fileName.endsWith('.json')) {
      try {
        const parsed = JSON.parse(fileString);
        records = Array.isArray(parsed) ? parsed : [parsed];
      } catch (parseError) {
        return reply.badRequest({
          error: 'Invalid JSON format',
          details: parseError.message,
        });
      }
    } else {
      return reply.badRequest({
        error: 'Unsupported file format. Please use CSV or JSON.',
      });
    }

    // Process each record
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const validation = validateImportRecord(record);

      if (!validation.valid) {
        rejectedRecords.push({
          rowNumber: i + 1,
          reason: validation.errors.join('; '),
        });
        continue;
      }

      try {
        // Create book with validated data
        const createdBook = await bookService.createBook({
          title: record.title,
          author: record.author,
          year: record.year ? parseInt(record.year, 10) : undefined,
          genre: record.genre || '',
        });

        importedIds.push(createdBook.id);
      } catch (error) {
        rejectedRecords.push({
          rowNumber: i + 1,
          reason: error.message || 'Failed to create book',
        });
      }
    }

    await itemService.invalidateItemsCache();

    return reply.code(201).send({
      message: 'Import completed',
      imported: importedIds.length,
      rejected: rejectedRecords.length,
      importedIds,
      rejectedRecords,
    });
  } catch (error) {
    request.server.log.error(error, 'Error importing books');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * POST /items/:id/image - Upload image for a book
 * Accepts only image/jpeg or image/png, max 5MB
 * Saves to uploads/{id}/image.{ext}
 * Updates book record with image path
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function uploadBookImage(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);

    // Check if book exists
    const book = await bookService.getBookById(id);
    if (!book) {
      return reply.notFound(MESSAGES.BOOK_NOT_FOUND);
    }

    // Get uploaded file
    const data = await request.file();
    if (!data) {
      return reply.badRequest({
        error: 'No file provided',
      });
    }

    // Validate mime type
    const validMimeTypes = ['image/jpeg', 'image/png'];
    if (!validMimeTypes.includes(data.mimetype)) {
      return reply.badRequest({
        error: 'Only JPEG and PNG images are supported',
      });
    }

    // Get file extension from mime type
    const ext = data.mimetype === 'image/jpeg' ? 'jpg' : 'png';

    // Read file buffer and check size (5MB max)
    const fileBuffer = await data.toBuffer();
    const maxSizeBytes = 5 * 1024 * 1024; // 5MB
    if (fileBuffer.length > maxSizeBytes) {
      return reply.badRequest({
        error: `File size exceeds 5MB limit (received: ${Math.round(fileBuffer.length / 1024 / 1024)}MB)`,
      });
    }

    // Use file storage service to save image
    const imagePath = await bookService.saveBookImage(id, fileBuffer, ext);

    // Update book with image path
    const updatedBook = await bookService.updateBook(id, {
      image: imagePath,
    });

    await itemService.invalidateItemsCache();

    return reply.code(200).send({
      message: 'Image uploaded successfully',
      book: {
        ...updatedBook,
        image: buildImageUrl(updatedBook.image, request),
      },
    });
  } catch (error) {
    request.server.log.error(error, 'Error uploading image');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * GET /api/v1/items/:id/details - Get item with external genre reference
 * Fetches item from file storage and enriches with genre name from external service
 * Includes retry logic, timeout, and caching
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function getItemDetails(request, reply) {
  try {
    const id = parseInt(request.params.id, 10);

    // Get item from repository
    const item = await bookService.getBookById(id);
    if (!item) {
      return reply.code(404).send({
        error: MESSAGES.BOOK_NOT_FOUND,
      });
    }

    // Fetch external reference data (genre name) and enrich item
    try {
      const enrichedItem = await itemService.getItemWithReferences(id, item);
      return reply.code(200).send({
        ...enrichedItem,
        image: buildImageUrl(enrichedItem.image, request),
      });
    } catch (fetchError) {
      request.server.log.warn(
        { error: fetchError.message },
        'Failed to fetch external references, returning item without genre',
      );
      // Return item with null genre if external service fails
      return reply.code(200).send({
        ...item,
        genre: null,
        image: buildImageUrl(item.image, request),
      });
    }
  } catch (error) {
    request.server.log.error(error, 'Error fetching item details');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}
