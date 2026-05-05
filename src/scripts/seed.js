/**
 * Data Seeding Script
 * Initializes the database with sample books
 * Run: npm run seed
 */

import mongoose from 'mongoose';
import { getBookModel } from '../db/models/book.model.js';

const INITIAL_BOOKS = [
  { id: 1, title: 'Kobzar', author: 'Shevchenko', year: 1840 },
  { id: 2, title: 'Lisova pisnia', author: 'Lesia Ukrainka', year: 1911 },
  { id: 3, title: 'Tini zabutykh predkiv', author: 'Kotsiubynsky', year: 1911 },
];

function shouldForceSeed() {
  return process.argv.includes('--force') || process.argv.includes('-f');
}

async function seed() {
  const { MONGO_URL, MONGO_DB_NAME } = process.env;

  if (!MONGO_URL || !MONGO_DB_NAME) {
    console.error('Missing MONGO_URL or MONGO_DB_NAME environment variables');
    process.exit(1);
  }

  try {
    console.log('Starting data seed...');

    await mongoose.connect(MONGO_URL, { dbName: MONGO_DB_NAME });
    const BookModel = getBookModel(mongoose.connection);

    const force = shouldForceSeed();
    const existingCount = await BookModel.estimatedDocumentCount();

    if (existingCount > 0 && !force) {
      console.log('Database already has data. Skipping seed.');
      return;
    }

    if (force && existingCount > 0) {
      await BookModel.deleteMany({});
      console.log('Existing data cleared.');
    }

    const payload = INITIAL_BOOKS.map((book) => ({
      _id: book.id,
      title: book.title,
      author: book.author,
      year: book.year,
    }));

    await BookModel.insertMany(payload);

    for (const book of INITIAL_BOOKS) {
      console.log(`✓ Seeded book: ${book.title} (ID: ${book.id})`);
    }

    console.log(`\n✓ Successfully seeded ${INITIAL_BOOKS.length} books`);
  } catch (error) {
    console.error('✗ Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
  }
}

// Run seed
seed();
