/**
 * Backup Utility Functions
 * Handles creating and managing data backups
 */

import {
  copyDir,
  removeDir,
  listDirs,
  getBackupDirPath,
  DATA_BACKUPS_DIR,
  DATA_ITEMS_DIR,
  ensureDir,
} from './file.js';

const MAX_BACKUPS = 5;

/**
 * Create a backup of all data files
 * Copies data/items/ to data/backups/{timestamp}/
 * Keeps only the last MAX_BACKUPS backups, deletes older ones
 * @returns {Promise<string>} - Timestamp of the backup created
 */
export async function createBackup() {
  try {
    // Create timestamp for backup directory
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = getBackupDirPath(timestamp);

    console.log(`Creating backup at: ${backupDir}`);

    // Copy data/items/ to backup directory
    await copyDir(DATA_ITEMS_DIR, backupDir);

    console.log(`✓ Backup created: ${timestamp}`);

    // Clean up old backups (keep only last MAX_BACKUPS)
    await cleanupOldBackups();

    return timestamp;
  } catch (error) {
    console.error('Backup creation failed:', error.message);
    throw error;
  }
}

/**
 * Remove old backups, keeping only the last MAX_BACKUPS
 * @returns {Promise<Array>} - Array of deleted backup directories
 */
export async function cleanupOldBackups() {
  try {
    await ensureDir(DATA_BACKUPS_DIR);
    const backups = await listDirs(DATA_BACKUPS_DIR);

    // Sort in reverse chronological order (newest first)
    backups.sort().reverse();

    const deletedBackups = [];

    // Delete backups older than MAX_BACKUPS
    for (let i = MAX_BACKUPS; i < backups.length; i++) {
      const oldBackupDir = getBackupDirPath(backups[i]);
      await removeDir(oldBackupDir);
      deletedBackups.push(backups[i]);
      console.log(`✓ Deleted old backup: ${backups[i]}`);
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
    const backups = await listDirs(DATA_BACKUPS_DIR);
    return backups.sort().reverse(); // Newest first
  } catch (error) {
    console.error('Failed to list backups:', error.message);
    return [];
  }
}
