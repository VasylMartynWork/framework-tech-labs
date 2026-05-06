/* eslint-disable no-restricted-properties */
/**
 * Schema Migration System
 * Applies schema.sql and stores schema hash in migrations table
 */

import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, '../db/schema.sql');

function normalizeSchema(schemaSql) {
  return schemaSql.replace(/\r\n/g, '\n').trim();
}

export function calculateSchemaHash(schemaSql) {
  const normalized = normalizeSchema(schemaSql);
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

async function readSchemaFile() {
  return fs.readFile(SCHEMA_PATH, 'utf-8');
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

async function createMigrationPool() {
  const config = getDbConfig();
  return mysql.createPool({
    ...config,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    multipleStatements: true,
  });
}

async function getLatestSchemaHash(db) {
  try {
    const [rows] = await db.query('SELECT schema_hash FROM migrations ORDER BY id DESC LIMIT 1');
    return rows.length > 0 ? rows[0].schema_hash : null;
  } catch (error) {
    if (error.code === 'ER_NO_SUCH_TABLE') {
      return null;
    }
    throw error;
  }
}

async function recordSchemaHash(db, hash) {
  await db.query('INSERT INTO migrations (schema_hash) VALUES (?)', [hash]);
}

export async function isMigrationNeeded(db) {
  try {
    if (!db) {
      throw new Error('Database connection is required for migration check');
    }

    const schemaSql = await readSchemaFile();
    const currentHash = calculateSchemaHash(schemaSql);
    const storedHash = await getLatestSchemaHash(db);

    return storedHash !== currentHash;
  } catch (error) {
    console.error('Error checking migration status:', error.message);
    return true;
  }
}

async function runMigration() {
  const schemaSql = await readSchemaFile();
  const currentHash = calculateSchemaHash(schemaSql);
  const pool = await createMigrationPool();

  try {
    await pool.query(schemaSql);

    const storedHash = await getLatestSchemaHash(pool);
    if (storedHash !== currentHash) {
      if (storedHash) {
        console.warn('Schema hash changed. Recording new migration hash.');
      }
      await recordSchemaHash(pool, currentHash);
    }

    console.log('✓ Migration complete');
    console.log(`  Current hash: ${currentHash}`);
  } catch (error) {
    console.error('Migration failed:', error.message);
    throw error;
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigration().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
}
