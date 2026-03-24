/**
 * Books Service
 * Contains business logic for book operations
 * Delegates to repository for data persistence
 */

import * as bookRepository from '#repositories/books';

/**
 * Get all books, optionally filtered by author
 * @param {Object} filters - Filter options
 * @param {string} [filters.author] - Optional author name filter
 * @returns {Promise<Array>} - Array of books
 */
export async function getAllBooks(filters = {}) {
  if (filters.author) {
    return bookRepository.findByAuthor(filters.author);
  }
  return bookRepository.findAll();
}

/**
 * Get single book by ID
 * @param {number} id - Book ID
 * @returns {Promise<Object|null>} - Book object or null
 */
export async function getBookById(id) {
  return bookRepository.findById(id);
}

/**
 * Create new book with validation
 * Applies business rules for new books
 * @param {Object} bookData - Book data (title, author, year optional)
 * @returns {Promise<Object>} - Created book
 */
export async function createBook(bookData) {
  // Business logic: year validation
  if (bookData.year) {
    const currentYear = new Date().getFullYear();
    if (bookData.year > currentYear) {
      throw new Error('Year cannot be in the future');
    }
  }

  return bookRepository.create(bookData);
}

/**
 * Update book with validation
 * Applies business rules for updates
 * @param {number} id - Book ID
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object|null>} - Updated book or null if not found
 * @throws {Error} - If book not found or validation fails
 */
export async function updateBook(id, updates) {
  const book = bookRepository.findById(id);
  if (!book) {
    return null;
  }

  // Business logic: year validation
  if (updates.year) {
    const currentYear = new Date().getFullYear();
    if (updates.year > currentYear) {
      throw new Error('Year cannot be in the future');
    }
  }

  return bookRepository.update(id, updates);
}

/**
 * Delete book by ID
 * @param {number} id - Book ID
 * @returns {Promise<boolean>} - True if deleted, false if not found
 */
export async function deleteBook(id) {
  return bookRepository.remove(id);
}
