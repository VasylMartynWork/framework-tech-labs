/* eslint-disable no-restricted-properties */
/**
 * Data Seeding Script
 * Initializes the database with sample books
 * Run: npm run seed
 */

import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { sql } from 'drizzle-orm';
import { createNewItem } from '#models/item.model';
import { books } from '../db/schema.js';

const INITIAL_BOOKS = [
  { title: 'Kobzar', author: 'Shevchenko', year: 1840 },
  { title: 'Lisova pisnia', author: 'Lesia Ukrainka', year: 1911 },
  { title: 'Tini zabutykh predkiv', author: 'Kotsiubynsky', year: 1911 },
];

function isForceMode() {
  return process.argv.includes('--force');
}

function getDbConfig() {
  const required = ['MYSQL_HOST', 'MYSQL_PORT', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_DB'];
  const missing = required.filter((key) => process.env[key] === undefined);

  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }

  return {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DB,
  };
}

async function createPool() {
  const config = getDbConfig();
  return mysql.createPool({
    ...config,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
  });
}

async function isBooksTableEmpty(db) {
  const rows = await db.select({ count: sql`count(*)` }).from(books);
  return Number(rows[0]?.count ?? 0) === 0;
}

async function seed() {
  const force = isForceMode();
  let pool;

  try {
    pool = await createPool();
    const db = drizzle(pool, { schema: { books }, mode: 'default' });
    console.log('Starting data seed...');

    if (!force) {
      const isEmpty = await isBooksTableEmpty(db);
      if (!isEmpty) {
        console.log('Database is not empty. Skipping seed. Use seed:force to reset.');
        return;
      }
    } else {
      await db.execute(sql.raw('TRUNCATE TABLE books'));
      console.log('✓ Cleared books table (force mode)');
    }

    for (const bookData of INITIAL_BOOKS) {
      const book = createNewItem(bookData);

      const [insertedRow] = await db
        .insert(books)
        .values({
          title: book.title,
          author: book.author,
          year: book.year,
          genreId: book.genreId,
          image: book.image,
        })
        .$returningId();

      console.log(`✓ Seeded book: ${book.title} (ID: ${insertedRow.id})`);
    }

    console.log(`\n✓ Successfully seeded ${INITIAL_BOOKS.length} books`);
  } catch (error) {
    console.error('✗ Seeding failed:', error.message);
    process.exit(1);
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

seed();
