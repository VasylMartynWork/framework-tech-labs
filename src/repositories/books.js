/**
 * Books Repository
 * Handles all data persistence operations for books using Drizzle
 * Repository is initialized via dependency injection
 */

import { eq, sql } from 'drizzle-orm';
import { ItemModel } from '#models/item.model';
import { books } from '../db/schema.js';

let repository = null;

export function createBookRepository(db) {
  if (!db) {
    throw new Error('Database connection is required');
  }

  async function* streamAll() {
    const rows = await findAll();

    for (const row of rows) {
      yield row;
    }
  }

  async function findAll() {
    return db.select().from(books).orderBy(books.id);
  }

  async function findById(id) {
    const rows = await db.select().from(books).where(eq(books.id, id)).limit(1);
    return rows.length > 0 ? rows[0] : null;
  }

  async function findByAuthor(author) {
    const pattern = `%${author.toLowerCase()}%`;
    return db
      .select()
      .from(books)
      .where(sql`LOWER(${books.author}) LIKE ${pattern}`)
      .orderBy(books.id);
  }

  async function create(bookData) {
    const year = bookData.year !== undefined ? bookData.year : ItemModel.year;
    const genreId = bookData.genreId !== undefined ? bookData.genreId : ItemModel.genreId;
    const image = bookData.image !== undefined ? bookData.image : ItemModel.image;

    const [insertedRow] = await db
      .insert(books)
      .values({
        title: bookData.title,
        author: bookData.author,
        year,
        genreId,
        image,
      })
      .$returningId();

    return {
      id: insertedRow.id,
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
    const updateValues = { ...updated };
    delete updateValues.id;

    await db.update(books).set(updateValues).where(eq(books.id, id));

    return updated;
  }

  async function remove(id) {
    const existing = await findById(id);
    if (!existing) return false;

    await db.delete(books).where(eq(books.id, id));
    return true;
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
