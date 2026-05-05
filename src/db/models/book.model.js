/**
 * Mongoose model for books
 */

import mongoose from 'mongoose';

const BookSchema = new mongoose.Schema(
  {
    _id: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    genreId: {
      type: Number,
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
  },
  {
    versionKey: false,
  },
);

export function getBookModel(db) {
  return db.models.Book || db.model('Book', BookSchema);
}
