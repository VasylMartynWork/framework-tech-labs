/**
 * Books Repository
 * Handles all data persistence operations for books
 * Stores each book as a separate JSON file in data/items/{id}.json
 * Uses atomic writes (tmp file + rename) for data consistency
 */

import { ItemModel } from '#models/item.model';
import {
  atomicWrite,
  readJsonFile,
  deleteFile,
  listFiles,
  getItemFilePath,
  ensureDir,
  DATA_ITEMS_DIR,
} from '#utils/file';

/**
 * Stream all books from repository one by one
 * Useful for endpoints that should avoid loading all records into memory
 * @returns {AsyncGenerator<Object>} - Async iterable of books sorted by ID
 */
export async function* streamAll() {
  await ensureDir(DATA_ITEMS_DIR);
  const files = await listFiles(DATA_ITEMS_DIR);

  const jsonFiles = files
    .filter((file) => file.endsWith('.json'))
    .sort((a, b) => {
      const left = parseInt(a.replace('.json', ''), 10);
      const right = parseInt(b.replace('.json', ''), 10);
      return left - right;
    });

  for (const file of jsonFiles) {
    const filePath = getItemFilePath(file.replace('.json', ''));
    try {
      const book = await readJsonFile(filePath);
      yield book;
    } catch (error) {
      console.warn(`Failed to stream book file ${file}:`, error.message);
    }
  }
}

/**
 * Get all books from repository
 * Reads all files from data/items/ directory
 * @returns {Promise<Array>} - Array of all books
 * @throws {Error} - Directory read error
 */
export async function findAll() {
  try {
    await ensureDir(DATA_ITEMS_DIR);
    const files = await listFiles(DATA_ITEMS_DIR);

    const books = [];
    for (const file of files) {
      if (file.endsWith('.json')) {
        const filePath = getItemFilePath(file.replace('.json', ''));
        try {
          const book = await readJsonFile(filePath);
          books.push(book);
        } catch (error) {
          // Skip corrupted files, log warning
          console.warn(`Failed to read book file ${file}:`, error.message);
        }
      }
    }

    // Sort by ID for consistent ordering
    return books.sort((a, b) => a.id - b.id);
  } catch (error) {
    console.error('Error reading all books:', error.message);
    throw error;
  }
}

/**
 * Get book by ID from repository
 * Reads specific file from data/items/{id}.json
 * @param {number} id - Book ID
 * @returns {Promise<Object|null>} - Book object or null if not found
 * @throws {Error} - File read error (except ENOENT)
 */
export async function findById(id) {
  const filePath = getItemFilePath(id);
  try {
    return await readJsonFile(filePath);
  } catch (error) {
    if (error.message.includes('not found')) {
      return null;
    }
    throw error;
  }
}

/**
 * Get books by author name (case-insensitive partial match)
 * @param {string} author - Author name to search for
 * @returns {Promise<Array>} - Filtered books array
 */
export async function findByAuthor(author) {
  const books = await findAll();
  return books.filter((book) => book.author.toLowerCase().includes(author.toLowerCase()));
}

/**
 * Create new book in repository
 * Generates ID automatically, creates file at data/items/{id}.json
 * Uses atomic write (tmp file + rename) for data consistency
 * @param {Object} bookData - Book data
 * @returns {Promise<Object>} - Created book with generated ID
 * @throws {Error} - File write error, ID generation error
 */
export async function create(bookData) {
  try {
    await ensureDir(DATA_ITEMS_DIR);

    // Generate new ID: find max existing ID and increment
    const allBooks = await findAll();
    const maxId = allBooks.length > 0 ? Math.max(...allBooks.map((b) => b.id)) : 0;
    const newId = maxId + 1;

    // Create book object with model defaults
    const newBook = {
      ...ItemModel,
      id: newId,
      title: bookData.title,
      author: bookData.author,
      year: bookData.year !== undefined ? bookData.year : ItemModel.year,
      genre: bookData.genre !== undefined ? bookData.genre : ItemModel.genre,
      image: bookData.image !== undefined ? bookData.image : ItemModel.image,
    };

    // Write to file atomically
    const filePath = getItemFilePath(newId);
    await atomicWrite(filePath, newBook);

    return { ...newBook };
  } catch (error) {
    console.error('Error creating book:', error.message);
    throw error;
  }
}

/**
 * Update book by ID in repository
 * Reads file, applies updates, writes back atomically
 * @param {number} id - Book ID
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object|null>} - Updated book or null if not found
 * @throws {Error} - File read/write error
 */
export async function update(id, updates) {
  try {
    const book = await findById(id);
    if (!book) return null;

    // Prevent changing ID
    const safeUpdates = { ...updates };
    delete safeUpdates.id;

    // Merge updates into existing book
    const updatedBook = { ...book, ...safeUpdates };

    // Write to file atomically
    const filePath = getItemFilePath(id);
    await atomicWrite(filePath, updatedBook);

    return { ...updatedBook };
  } catch (error) {
    console.error(`Error updating book ${id}:`, error.message);
    throw error;
  }
}

/**
 * Delete book by ID from repository
 * Removes file at data/items/{id}.json
 * @param {number} id - Book ID
 * @returns {Promise<boolean>} - True if deleted, false if not found
 * @throws {Error} - File delete error
 */
export async function remove(id) {
  try {
    const filePath = getItemFilePath(id);
    return await deleteFile(filePath);
  } catch (error) {
    console.error(`Error deleting book ${id}:`, error.message);
    throw error;
  }
}
