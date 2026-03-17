/**
 * Books controller with AJV validation
 */

import { getAllBooks, getBooksByAuthor, addBook, updateBook, deleteBook } from '#data/books';
import {
  validateBookData,
  validateBookPatchData,
  validateQueryParams,
  validateBookIdParams,
} from '#validators/validator';
import { HTTP_STATUS_CODES, MESSAGES } from '#constants';

/**
 * Get all books with optional author filter
 * @param {Object} queryParams - Query parameters
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
export function getBooks(queryParams, res) {
  // Validate query parameters
  const { valid, errors } = validateQueryParams(queryParams);
  if (!valid) {
    res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
    res.end(
      JSON.stringify({
        error: 'Invalid query parameters',
        details: errors,
      }),
    );
    return;
  }

  const authorQuery = queryParams.author || null;
  let filteredBooks = getAllBooks();

  if (authorQuery) {
    filteredBooks = getBooksByAuthor(authorQuery);
  }

  res.statusCode = HTTP_STATUS_CODES.OK;
  res.end(
    JSON.stringify({
      total: filteredBooks.length,
      books: filteredBooks,
    }),
  );
}

/**
 * Create a new book
 * @param {Object} bookData - Book data from request body
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
export function createBook(bookData, res) {
  // Validate book data
  const { valid, errors } = validateBookData(bookData);
  if (!valid) {
    res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
    res.end(
      JSON.stringify({
        error: 'Validation failed',
        details: errors,
      }),
    );
    return;
  }

  const newBook = addBook(bookData);

  res.statusCode = HTTP_STATUS_CODES.CREATED;
  res.end(
    JSON.stringify({
      message: MESSAGES.BOOK_ADDED,
      book: newBook,
    }),
  );
}

/**
 * Update a book by ID
 * @param {string} bookId - Book ID from URL params
 * @param {Object} updateData - Update data from request body
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
export function patchBook(bookId, updateData, res) {
  // Validate ID parameter
  const { valid: idValid, errors: idErrors } = validateBookIdParams({ id: bookId });
  if (!idValid) {
    res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
    res.end(
      JSON.stringify({
        error: 'Invalid book ID',
        details: idErrors,
      }),
    );
    return;
  }

  // Validate update data
  const { valid: dataValid, errors: dataErrors } = validateBookPatchData(updateData);
  if (!dataValid) {
    res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
    res.end(
      JSON.stringify({
        error: 'Validation failed',
        details: dataErrors,
      }),
    );
    return;
  }

  const id = parseInt(bookId, 10);
  const updatedBook = updateBook(id, updateData);

  if (!updatedBook) {
    res.statusCode = HTTP_STATUS_CODES.NOT_FOUND;
    res.end(
      JSON.stringify({
        error: MESSAGES.BOOK_NOT_FOUND,
      }),
    );
    return;
  }

  res.statusCode = HTTP_STATUS_CODES.OK;
  res.end(
    JSON.stringify({
      message: MESSAGES.BOOK_UPDATED,
      book: updatedBook,
    }),
  );
}

/**
 * Delete a book by ID
 * @param {string} bookId - Book ID from URL params
 * @param {OutgoingMessage} res - Response object
 * @returns {void}
 */
export function deleteBookById(bookId, res) {
  // Validate ID parameter
  const { valid, errors } = validateBookIdParams({ id: bookId });
  if (!valid) {
    res.statusCode = HTTP_STATUS_CODES.BAD_REQUEST;
    res.end(
      JSON.stringify({
        error: 'Invalid book ID',
        details: errors,
      }),
    );
    return;
  }

  const id = parseInt(bookId, 10);
  const deleted = deleteBook(id);

  if (!deleted) {
    res.statusCode = HTTP_STATUS_CODES.NOT_FOUND;
    res.end(
      JSON.stringify({
        error: MESSAGES.BOOK_NOT_FOUND_DELETE,
      }),
    );
    return;
  }

  res.statusCode = HTTP_STATUS_CODES.OK;
  res.end(
    JSON.stringify({
      message: MESSAGES.BOOK_REMOVED,
    }),
  );
}
