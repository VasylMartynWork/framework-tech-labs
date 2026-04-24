/**
 * File Utility Functions
 * Provides atomic file operations, path handling, and URL building
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../');
const DATA_ITEMS_DIR = path.join(PROJECT_ROOT, 'data/items');
const DATA_BACKUPS_DIR = path.join(PROJECT_ROOT, 'data/backups');
const UPLOADS_DIR = path.join(PROJECT_ROOT, 'uploads');

/**
 * Ensure directory exists, create if not
 * @param {string} dirPath - Directory path to ensure exists
 * @returns {Promise<void>}
 */
export async function ensureDir(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    if (error.code !== 'EEXIST') {
      throw error;
    }
  }
}

/**
 * Atomically write data to a file
 * Writes to temporary file first, then renames (atomic operation)
 * @param {string} filePath - Target file path
 * @param {Object} data - Data to write (will be JSON stringified)
 * @returns {Promise<void>}
 * @throws {Error} - File write error or atomic rename failure
 */
export async function atomicWrite(filePath, data) {
  const tmpFilePath = `${filePath}.tmp`;
  const dir = path.dirname(filePath);

  try {
    // Ensure directory exists
    await ensureDir(dir);

    // Write to temporary file
    const jsonContent = JSON.stringify(data, null, 2);
    await fs.writeFile(tmpFilePath, jsonContent, 'utf-8');

    // Atomically rename (rename is atomic in most filesystems)
    await fs.rename(tmpFilePath, filePath);
  } catch (error) {
    // Cleanup temporary file if it exists
    try {
      await fs.unlink(tmpFilePath);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

/**
 * Read JSON file
 * @param {string} filePath - Path to JSON file
 * @returns {Promise<Object>} - Parsed JSON content
 * @throws {Error} - File read error or JSON parse error
 */
export async function readJsonFile(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`File not found: ${filePath}`);
    }
    throw error;
  }
}

/**
 * Delete file if it exists
 * @param {string} filePath - File to delete
 * @returns {Promise<boolean>} - True if deleted, false if did not exist
 */
export async function deleteFile(filePath) {
  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

/**
 * List all files in directory
 * @param {string} dirPath - Directory path
 * @returns {Promise<Array>} - Array of file names
 */
export async function listFiles(dirPath) {
  try {
    const files = await fs.readdir(dirPath);
    return files.filter((f) => !f.endsWith('.tmp'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/**
 * Build full URL for image
 * @param {string} imagePath - Relative image path (e.g., "/1/image.jpg")
 * @param {FastifyRequest} request - Fastify request object
 * @returns {string|null} - Full URL or null if imagePath is null
 */
export function buildImageUrl(imagePath, request) {
  if (!imagePath) return null;
  const protocol = 'http';
  const host = request.hostname || request.host || 'localhost';
  const port = request.getEnvs().PORT || 3000;
  return `${protocol}://${host}:${port}/uploads${imagePath}`;
}

/**
 * Get item file path by ID
 * @param {string|number} id - Item ID
 * @returns {string} - Path to items/{id}.json file
 */
export function getItemFilePath(id) {
  return path.join(DATA_ITEMS_DIR, `${id}.json`);
}

/**
 * Get backup directory path for timestamp
 * @param {string} timestamp - Timestamp (usually ISO string or Date().getTime())
 * @returns {string} - Path to backups/{timestamp}/ directory
 */
export function getBackupDirPath(timestamp) {
  return path.join(DATA_BACKUPS_DIR, timestamp);
}

/**
 * Get gzip backup file path for timestamp
 * @param {string} timestamp - Backup timestamp
 * @returns {string} - Path to backups/{timestamp}.gz
 */
export function getBackupFilePath(timestamp) {
  return path.join(DATA_BACKUPS_DIR, `${timestamp}.gz`);
}

/**
 * Copy file
 * @param {string} srcPath - Source file path
 * @param {string} destPath - Destination file path
 * @returns {Promise<void>}
 */
export async function copyFile(srcPath, destPath) {
  const dir = path.dirname(destPath);
  await ensureDir(dir);
  await fs.copyFile(srcPath, destPath);
}

/**
 * Copy directory recursively
 * @param {string} srcDir - Source directory
 * @param {string} destDir - Destination directory
 * @returns {Promise<void>}
 */
export async function copyDir(srcDir, destDir) {
  try {
    await ensureDir(destDir);
    const entries = await fs.readdir(srcDir, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(srcDir, entry.name);
      const destPath = path.join(destDir, entry.name);

      if (entry.isDirectory()) {
        await copyDir(srcPath, destPath);
      } else {
        await copyFile(srcPath, destPath);
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

/**
 * Remove directory recursively
 * @param {string} dirPath - Directory to remove
 * @returns {Promise<void>}
 */
export async function removeDir(dirPath) {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

/**
 * List directories in a path
 * @param {string} dirPath - Directory path
 * @returns {Promise<Array>} - Array of directory names
 */
export async function listDirs(dirPath) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/**
 * Get file stats
 * @param {string} filePath - File path
 * @returns {Promise<Object>} - File stats
 */
export async function getFileStats(filePath) {
  return fs.stat(filePath);
}

export { DATA_ITEMS_DIR, DATA_BACKUPS_DIR, UPLOADS_DIR, PROJECT_ROOT };
