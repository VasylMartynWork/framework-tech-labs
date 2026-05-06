/**
 * Books Repository
 * Handles all data persistence operations for books using MySQL
 * Repository is initialized via dependency injection
 */

import { ItemModel } from '#models/item.model';

let repository = null;

export function createBookRepository(db) {
  if (!db) {
    throw new Error('Database connection is required');
  }

  const mapRow = (row) => ({
    id: row.id,
    title: row.title,
    author: row.author,
    year: row.year,
    genreId: row.genre_id,
    image: row.image,
  });

  async function* streamAll() {
    const [rows] = await db.query(
      'SELECT id, title, author, year, genre_id, image FROM books ORDER BY id',
    );

    for (const row of rows) {
      yield mapRow(row);
    }
  }

  async function findAll() {
    const [rows] = await db.query(
      'SELECT id, title, author, year, genre_id, image FROM books ORDER BY id',
    );
    return rows.map(mapRow);
  }

  async function findById(id) {
    const [rows] = await db.query(
      'SELECT id, title, author, year, genre_id, image FROM books WHERE id = ? LIMIT 1',
      [id],
    );
    return rows.length > 0 ? mapRow(rows[0]) : null;
  }

  async function findByAuthor(author) {
    const [rows] = await db.query(
      'SELECT id, title, author, year, genre_id, image FROM books WHERE LOWER(author) LIKE ? ORDER BY id',
      [`%${author.toLowerCase()}%`],
    );
    return rows.map(mapRow);
  }

  async function create(bookData) {
    const year = bookData.year !== undefined ? bookData.year : ItemModel.year;
    const genreId = bookData.genreId !== undefined ? bookData.genreId : ItemModel.genreId;
    const image = bookData.image !== undefined ? bookData.image : ItemModel.image;

    const [result] = await db.query(
      'INSERT INTO books (title, author, year, genre_id, image) VALUES (?, ?, ?, ?, ?)',
      [bookData.title, bookData.author, year, genreId, image],
    );

    return {
      id: result.insertId,
      title: bookData.title,
      author: bookData.author,
      year,
      genreId,
      image,
    };
  }

  async function update(id, updates) {
    const existing = await findById(id);
    if (!existing) return null;

    const safeUpdates = { ...updates };
    delete safeUpdates.id;

    const updated = { ...existing, ...safeUpdates };

    await db.query(
      'UPDATE books SET title = ?, author = ?, year = ?, genre_id = ?, image = ? WHERE id = ?',
      [updated.title, updated.author, updated.year, updated.genreId, updated.image, id],
    );

    return updated;
  }

  async function remove(id) {
    const [result] = await db.query('DELETE FROM books WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }

  return {
    streamAll,
    findAll,
    findById,
    findByAuthor,
    create,
    update,
    remove,
  };
}

export function initBookRepository(db) {
  repository = createBookRepository(db);
  return repository;
}

function getRepository() {
  if (!repository) {
    throw new Error('Book repository is not initialized. Call initBookRepository() first.');
  }
  return repository;
}

export async function* streamAll() {
  for await (const book of getRepository().streamAll()) {
    yield book;
  }
}

export async function findAll() {
  return getRepository().findAll();
}

export async function findById(id) {
  return getRepository().findById(id);
}

export async function findByAuthor(author) {
  return getRepository().findByAuthor(author);
}

export async function create(bookData) {
  return getRepository().create(bookData);
}

export async function update(id, updates) {
  return getRepository().update(id, updates);
}

export async function remove(id) {
  return getRepository().remove(id);
}
