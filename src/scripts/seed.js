/* eslint-disable no-restricted-properties */
/**
 * Data Seeding Script
 * Initializes the database with sample books
 * Run: npm run seed
 */

import mysql from 'mysql2/promise';
import { ItemModel } from '#models/item.model';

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
  const [rows] = await db.query('SELECT COUNT(*) AS count FROM books');
  return rows[0].count === 0;
}

async function seed() {
  const force = isForceMode();
  let pool;

  try {
    pool = await createPool();
    console.log('Starting data seed...');

    if (!force) {
      const isEmpty = await isBooksTableEmpty(pool);
      if (!isEmpty) {
        console.log('Database is not empty. Skipping seed. Use seed:force to reset.');
        return;
      }
    } else {
      await pool.query('TRUNCATE TABLE books');
      console.log('✓ Cleared books table (force mode)');
    }

    for (const bookData of INITIAL_BOOKS) {
      const book = {
        ...ItemModel,
        ...bookData,
      };

      const [result] = await pool.query(
        'INSERT INTO books (title, author, year, genre_id, image) VALUES (?, ?, ?, ?, ?)',
        [book.title, book.author, book.year, book.genreId, book.image],
      );

      console.log(`✓ Seeded book: ${book.title} (ID: ${result.insertId})`);
    }

    console.log(`\n✓ Successfully seeded ${INITIAL_BOOKS.length} books`);
  } catch (error) {
    if (error.code === 'ER_NO_SUCH_TABLE') {
      console.error('✗ Books table not found. Run "npm run migrate" first.');
    } else {
      console.error('✗ Seeding failed:', error.message);
    }
    process.exit(1);
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

seed();
