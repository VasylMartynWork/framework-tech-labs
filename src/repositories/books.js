/**
 * Books Repository
 * Handles all data persistence operations for books
 * Abstraction layer over the storage mechanism (in-memory array)
 */

let BOOKS = [
  { id: 1, title: 'Kobzar', author: 'Shevchenko', year: 1840 },
  { id: 2, title: 'Lisova pisnia', author: 'Lesia Ukrainka', year: 1911 },
  { id: 3, title: 'Tini zabutykh predkiv', author: 'Kotsiubynsky', year: 1911 },
];

/**
 * Get all books from repository
 * @returns {Array} - Array of all books
 */
export function findAll() {
  return [...BOOKS];
}

/**
 * Get book by ID from repository
 * @param {number} id - Book ID
 * @returns {Object|null} - Book object or null if not found
 */
export function findById(id) {
  return BOOKS.find((book) => book.id === id) || null;
}

/**
 * Get books by author name (case-insensitive partial match)
 * @param {string} author - Author name to search for
 * @returns {Array} - Filtered books array
 */
export function findByAuthor(author) {
  return BOOKS.filter((book) =>
    book.author.toLowerCase().includes(author.toLowerCase()),
  );
}

/**
 * Create new book in repository
 * Generates ID automatically based on max existing ID
 * @param {Object} bookData - Book data (title, author, year optional)
 * @returns {Object} - Created book with generated ID
 */
export function create(bookData) {
  const newBook = {
    id: Math.max(...BOOKS.map((b) => b.id), 0) + 1,
    title: bookData.title,
    author: bookData.author,
    year: bookData.year || new Date().getFullYear(),
  };
  BOOKS.push(newBook);
  return { ...newBook };
}

/**
 * Update book by ID in repository
 * @param {number} id - Book ID
 * @param {Object} updates - Fields to update
 * @returns {Object|null} - Updated book or null if not found
 */
export function update(id, updates) {
  const bookIndex = BOOKS.findIndex((book) => book.id === id);
  if (bookIndex === -1) return null;

  // Prevent changing ID
  const safeUpdates = { ...updates };
  delete safeUpdates.id;

  BOOKS[bookIndex] = { ...BOOKS[bookIndex], ...safeUpdates };
  return { ...BOOKS[bookIndex] };
}

/**
 * Delete book by ID from repository
 * @param {number} id - Book ID
 * @returns {boolean} - True if deleted, false if not found
 */
export function remove(id) {
  const initialLength = BOOKS.length;
  BOOKS = BOOKS.filter((book) => book.id !== id);
  return BOOKS.length < initialLength;
}
