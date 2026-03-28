/**
 * Data Seeding Script
 * Initializes the database with sample books
 * Run: npm run seed
 */

import { atomicWrite, ensureDir, getItemFilePath, DATA_ITEMS_DIR } from '#utils/file';
import { ItemModel } from '#models/item.model';

const INITIAL_BOOKS = [
  { id: 1, title: 'Kobzar', author: 'Shevchenko', year: 1840 },
  { id: 2, title: 'Lisova pisnia', author: 'Lesia Ukrainka', year: 1911 },
  { id: 3, title: 'Tini zabutykh predkiv', author: 'Kotsiubynsky', year: 1911 },
];

async function seed() {
  try {
    console.log('Starting data seed...');

    // Ensure data directory exists
    await ensureDir(DATA_ITEMS_DIR);

    // Create file for each initial book
    for (const bookData of INITIAL_BOOKS) {
      const book = {
        ...ItemModel,
        ...bookData,
      };
      const filePath = getItemFilePath(book.id);
      await atomicWrite(filePath, book);
      console.log(`✓ Seeded book: ${book.title} (ID: ${book.id})`);
    }

    console.log(`\n✓ Successfully seeded ${INITIAL_BOOKS.length} books`);
  } catch (error) {
    console.error('✗ Seeding failed:', error.message);
    process.exit(1);
  }
}

// Run seed
seed();
