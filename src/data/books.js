/**
 * Books data storage
 */

let BOOKS = [
  { id: 1, title: 'Kobzar', author: 'Shevchenko', year: 1840 },
  { id: 2, title: 'Lisova pisnia', author: 'Lesia Ukrainka', year: 1911 },
  { id: 3, title: 'Tini zabutykh predkiv', author: 'Kotsiubynsky', year: 1911 },
];

/**
 * Get all books
 * @returns {Array} - Array of books
 */
function getAllBooks() {
  return BOOKS;
}

/**
 * Get book by ID
 * @param {number} id - Book ID
 * @returns {Object|null} - Book object or null if not found
 */
function getBookById(id) {
  return BOOKS.find((book) => book.id === id);
}

/**
 * Get books by author (case-insensitive)
 * @param {string} author - Author name
 * @returns {Array} - Filtered books array
 */
function getBooksByAuthor(author) {
  return BOOKS.filter((book) => book.author.toLowerCase().includes(author.toLowerCase()));
}

/**
 * Add new book
 * @param {Object} book - Book object
 * @returns {Object} - Added book with generated ID
 */
function addBook(book) {
  const newBook = {
    id: Math.max(...BOOKS.map((b) => b.id), 0) + 1,
    title: book.title,
    author: book.author,
    year: book.year || new Date().getFullYear(),
  };
  BOOKS.push(newBook);
  return newBook;
}

/**
 * Update book by ID
 * @param {number} id - Book ID
 * @param {Object} updates - Fields to update
 * @returns {Object|null} - Updated book or null if not found
 */
function updateBook(id, updates) {
  const bookIndex = BOOKS.findIndex((book) => book.id === id);
  if (bookIndex === -1) return null;

  // Prevent changing ID
  if (updates.id !== undefined) {
    delete updates.id;
  }

  BOOKS[bookIndex] = { ...BOOKS[bookIndex], ...updates };
  return BOOKS[bookIndex];
}

/**
 * Delete book by ID
 * @param {number} id - Book ID
 * @returns {boolean} - True if deleted, false if not found
 */
function deleteBook(id) {
  const initialLength = BOOKS.length;
  BOOKS = BOOKS.filter((book) => book.id !== id);
  return BOOKS.length < initialLength;
}

module.exports = {
  getAllBooks,
  getBookById,
  getBooksByAuthor,
  addBook,
  updateBook,
  deleteBook,
};
