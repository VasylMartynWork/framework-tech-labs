/**
 * Data Migration System
 * Handles schema migration with version hashing
 */

import crypto from 'crypto';
import {
  atomicWrite,
  readJsonFile,
  listFiles,
  getItemFilePath,
  ensureDir,
  DATA_ITEMS_DIR,
  PROJECT_ROOT,
} from '#utils/file';
import { ItemModel } from '#models/item.model';

const VERSION_FILE = `${PROJECT_ROOT}/data/version.json`;

/**
 * Calculate hash of the current item model
 * Uses MD5 hash of JSON stringified model
 * @returns {string} - MD5 hash of current model
 */
export function calculateModelHash() {
  const modelString = JSON.stringify(ItemModel, Object.keys(ItemModel).sort());
  return crypto.createHash('md5').update(modelString).digest('hex');
}

/**
 * Read current model hash from version.json
 * @returns {Promise<Object>} - Version object with hash and timestamp
 */
export async function readVersionFile() {
  try {
    return await readJsonFile(VERSION_FILE);
  } catch {
    // Version file doesn't exist yet
    return { hash: null, timestamp: null };
  }
}

/**
 * Write version file with current hash
 * @param {string} hash - Model hash
 * @returns {Promise<void>}
 */
export async function writeVersionFile(hash) {
  const versionData = {
    hash,
    timestamp: new Date().toISOString(),
    modelKeys: Object.keys(ItemModel),
  };
  await atomicWrite(VERSION_FILE, versionData);
}

/**
 * Migrate all data files to match current model structure
 * Adds missing fields with default values from ItemModel
 * @returns {Promise<Object>} - Migration result with counts
 */
export async function migrateData() {
  try {
    console.log('Starting data migration...');

    await ensureDir(DATA_ITEMS_DIR);
    const files = await listFiles(DATA_ITEMS_DIR);
    let migratedCount = 0;

    for (const file of files) {
      if (file.endsWith('.json')) {
        const id = file.replace('.json', '');
        const filePath = getItemFilePath(id);

        try {
          const item = await readJsonFile(filePath);

          // Merge with ItemModel to add missing fields
          const migratedItem = {
            ...ItemModel,
            ...item,
            // Ensure ID is preserved
            id: item.id,
          };

          // Write migrated item back
          await atomicWrite(filePath, migratedItem);
          migratedCount++;
          console.log(`✓ Migrated item: ${id}`);
        } catch (error) {
          console.warn(`✗ Failed to migrate item ${id}:`, error.message);
        }
      }
    }

    // Update version file
    const currentHash = calculateModelHash();
    await writeVersionFile(currentHash);

    console.log(`✓ Migration complete: ${migratedCount} items migrated`);

    return {
      migratedCount,
      hash: currentHash,
    };
  } catch (error) {
    console.error('Migration failed:', error.message);
    throw error;
  }
}

/**
 * Check if migration is needed
 * @returns {Promise<boolean>} - True if migration needed, false otherwise
 */
export async function isMigrationNeeded() {
  try {
    const currentHash = calculateModelHash();
    const versionData = await readVersionFile();
    return versionData.hash !== currentHash;
  } catch (error) {
    console.error('Error checking migration status:', error.message);
    return true; // Assume migration needed on error
  }
}

/**
 * Run migration if this file is executed directly
 * Usage: npm run migrate
 */
async function runMigrationIfNeeded() {
  const migrationNeeded = await isMigrationNeeded();

  if (migrationNeeded) {
    console.log('Migration needed. Starting...\n');
    await migrateData();
  } else {
    console.log('✓ Data schema is up to date. No migration needed.');
    console.log(`  Current hash: ${calculateModelHash()}`);
  }
}

// Execute if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrationIfNeeded().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
}
