/**
 * Books Repository
 * Handles all data persistence operations for books using MongoDB
 */

import { getBookModel } from '../db/models/book.model.js';

let repository = null;

function getRepository() {
  if (!repository) {
    throw new Error('Books repository is not initialized');
  }

  return repository;
}

function mapBook(doc) {
  if (!doc) return null;

  const { _id, ...rest } = doc;
  return {
    id: _id,
    ...rest,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeGenreId(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function buildCreatePayload(bookData) {
  const payload = {
    title: bookData.title,
    author: bookData.author,
  };

  if (hasOwn(bookData, 'year')) {
    payload.year = bookData.year;
  }

  if (hasOwn(bookData, 'image')) {
    payload.image = bookData.image;
  }

  if (hasOwn(bookData, 'genreId') || hasOwn(bookData, 'genre')) {
    payload.genreId = normalizeGenreId(
      hasOwn(bookData, 'genreId') ? bookData.genreId : bookData.genre,
    );
  }

  return payload;
}

function buildUpdatePayload(updates) {
  const payload = {};

  if (hasOwn(updates, 'title')) {
    payload.title = updates.title;
  }

  if (hasOwn(updates, 'author')) {
    payload.author = updates.author;
  }

  if (hasOwn(updates, 'year')) {
    payload.year = updates.year;
  }

  if (hasOwn(updates, 'image')) {
    payload.image = updates.image;
  }

  if (hasOwn(updates, 'genreId') || hasOwn(updates, 'genre')) {
    payload.genreId = normalizeGenreId(
      hasOwn(updates, 'genreId') ? updates.genreId : updates.genre,
    );
  }

  return payload;
}

async function getNextId(BookModel) {
  const lastBook = await BookModel.findOne().sort({ _id: -1 }).select({ _id: 1 }).lean();
  return lastBook ? Number(lastBook._id) + 1 : 1;
}

export function createBooksRepository(db) {
  const BookModel = getBookModel(db);

  async function* streamAll() {
    const cursor = BookModel.find().sort({ _id: 1 }).lean().cursor();

    for await (const doc of cursor) {
      yield mapBook(doc);
    }
  }

  async function findAll() {
    const docs = await BookModel.find().sort({ _id: 1 }).lean();
    return docs.map(mapBook);
  }

  async function findById(id) {
    const doc = await BookModel.findById(id).lean();
    return mapBook(doc);
  }

  async function findByAuthor(author) {
    const regex = new RegExp(escapeRegex(author), 'i');
    const docs = await BookModel.find({ author: regex }).sort({ _id: 1 }).lean();
    return docs.map(mapBook);
  }

  async function create(bookData) {
    const newId = await getNextId(BookModel);
    const payload = buildCreatePayload(bookData);
    const created = await BookModel.create({ _id: newId, ...payload });
    return mapBook(created.toObject());
  }

  async function update(id, updates) {
    const payload = buildUpdatePayload(updates);

    const updated = await BookModel.findOneAndUpdate(
      { _id: id },
      { $set: payload },
      { new: true },
    ).lean();

    return mapBook(updated);
  }

  async function remove(id) {
    const result = await BookModel.deleteOne({ _id: id });
    return result.deletedCount > 0;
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

export function initBooksRepository(db) {
  repository = createBooksRepository(db);
}

export function streamAll() {
  return getRepository().streamAll();
}

export function findAll() {
  return getRepository().findAll();
}

export function findById(id) {
  return getRepository().findById(id);
}

export function findByAuthor(author) {
  return getRepository().findByAuthor(author);
}

export function create(bookData) {
  return getRepository().create(bookData);
}

export function update(id, updates) {
  return getRepository().update(id, updates);
}

export function remove(id) {
  return getRepository().remove(id);
}
