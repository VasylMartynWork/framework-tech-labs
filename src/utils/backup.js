/**
 * Backup Utility Functions
 * Handles creating and managing data backups
 */

import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import { createGzip } from 'zlib';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import path from 'path';
import {
  getBackupFilePath,
  DATA_BACKUPS_DIR,
  DATA_ITEMS_DIR,
  ensureDir,
  listFiles,
} from './file.js';

const MAX_BACKUPS = 5;

/**
 * Create a backup of all data files
 * Concatenates data/items/*.json into a single gzip archive
 * Keeps only the last MAX_BACKUPS backups, deletes older ones
 * @returns {Promise<string>} - Timestamp of the backup created
 */
export async function createBackup() {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFilePath = getBackupFilePath(timestamp);

    await ensureDir(DATA_BACKUPS_DIR);

    const source = Readable.from(streamItemFiles());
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
 * Stream content of all json files from data/items/ one by one
 * @returns {AsyncGenerator<Buffer|string>}
 */
async function* streamItemFiles() {
  await ensureDir(DATA_ITEMS_DIR);
  const files = await listFiles(DATA_ITEMS_DIR);

  const jsonFiles = files
    .filter((file) => file.endsWith('.json'))
    .sort((a, b) => {
      const left = parseInt(a.replace('.json', ''), 10);
      const right = parseInt(b.replace('.json', ''), 10);
      return left - right;
    });

  for (const file of jsonFiles) {
    const input = createReadStream(path.join(DATA_ITEMS_DIR, file));
    for await (const chunk of input) {
      yield chunk;
    }
    yield '\n';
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
