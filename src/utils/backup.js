/**
 * Backup Utility Functions
 * Handles creating and managing data backups
 */

import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import { createGzip } from 'zlib';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import path from 'path';
import { getBackupFilePath, DATA_BACKUPS_DIR, ensureDir } from './file.js';
import * as bookRepository from '#repositories/books';

const MAX_BACKUPS = 5;

/**
 * Create a backup of all items from the database
 * Concatenates JSON lines into a single gzip archive
 * Keeps only the last MAX_BACKUPS backups, deletes older ones
 * @returns {Promise<string>} - Timestamp of the backup created
 */
export async function createBackup() {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFilePath = getBackupFilePath(timestamp);

    await ensureDir(DATA_BACKUPS_DIR);

    const source = Readable.from(streamItemRecords());
    const gzip = createGzip();
    const destination = createWriteStream(backupFilePath);

    await pipeline(source, gzip, destination);

    console.log(`✓ Backup created: ${timestamp}.gz`);

    await cleanupOldBackups();

    return timestamp;
  } catch (error) {
    console.error('Backup creation failed:', error.message);
    throw error;
  }
}

/**
 * Stream content of all items from the database
 * @returns {AsyncGenerator<string>}
 */
async function* streamItemRecords() {
  for await (const book of bookRepository.streamAll()) {
    yield `${JSON.stringify(book)}\n`;
  }
}

/**
 * Remove old backups, keeping only the last MAX_BACKUPS
 * @returns {Promise<Array>} - Array of deleted backup entries
 */
export async function cleanupOldBackups() {
  try {
    await ensureDir(DATA_BACKUPS_DIR);
    const entries = await fs.readdir(DATA_BACKUPS_DIR, { withFileTypes: true });
    const backups = entries
      .map((entry) => ({
        name: entry.name,
        isDirectory: entry.isDirectory(),
      }))
      .filter((entry) => entry.isDirectory || entry.name.endsWith('.gz'))
      .sort((a, b) => b.name.localeCompare(a.name));

    const deletedBackups = [];

    for (let i = MAX_BACKUPS; i < backups.length; i++) {
      const oldBackup = backups[i];
      const oldBackupPath = path.join(DATA_BACKUPS_DIR, oldBackup.name);

      if (oldBackup.isDirectory) {
        await fs.rm(oldBackupPath, { recursive: true, force: true });
      } else {
        await fs.unlink(oldBackupPath);
      }

      deletedBackups.push(oldBackup.name);
      console.log(`✓ Deleted old backup: ${oldBackup.name}`);
    }

    return deletedBackups;
  } catch (error) {
    console.error('Cleanup failed:', error.message);
    throw error;
  }
}

/**
 * Get list of all backups
 * @returns {Promise<Array>} - Array of backup timestamps
 */
export async function listBackups() {
  try {
    await ensureDir(DATA_BACKUPS_DIR);
    const entries = await fs.readdir(DATA_BACKUPS_DIR, { withFileTypes: true });
    return entries
      .filter((entry) => entry.name.endsWith('.gz'))
      .map((entry) => entry.name.replace('.gz', ''))
      .sort()
      .reverse();
  } catch (error) {
    console.error('Failed to list backups:', error.message);
    return [];
  }
}
