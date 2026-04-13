/**
 * Fetch Utility with Retry Logic, Timeout, and Caching
 * Provides robust HTTP requests with exponential backoff and TTL-based caching
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureDir, readJsonFile, atomicWrite } from '#utils/file';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../');
const CACHE_DIR = path.join(PROJECT_ROOT, 'data/cache');

const RETRY_DELAYS = [1000, 2000, 4000]; // 1s, 2s, 4s delays
const TIMEOUT = 5000; // 5 seconds
const CACHE_TTL = 120 * 1000; // 120 seconds in milliseconds

/**
 * Fetch with retry logic, timeout, and caching
 * Attempts 3 times with exponential backoff and checks cache first
 * @param {string} url - URL to fetch
 * @param {Object} options - Additional fetch options
 * @returns {Promise<any>} - Parsed JSON response
 * @throws {Error} - If all retries fail and no cache available
 */
export async function fetchWithRetryAndCache(url, options = {}) {
  const cacheKey = getCacheKey(url);
  const cachedData = await getCachedData(cacheKey);

  // Return cached data if available and TTL is valid
  if (cachedData) {
    console.log(`[CACHE HIT] ${url}`);
    return cachedData.data;
  }

  // Try to fetch with retry logic
  const maxRetries = RETRY_DELAYS.length + 1; // 3 retries + 1 initial attempt = 4 total

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[FETCH] ${url} (attempt ${attempt}/${maxRetries})`);

      const data = await fetchWithTimeout(url, options);

      // Cache successful response
      await cacheData(cacheKey, data);

      return data;
    } catch (error) {
      const isLastAttempt = attempt === maxRetries;

      if (isLastAttempt) {
        console.error(`[FETCH FAILED] ${url} after ${maxRetries} attempts`);
        throw new Error(`Failed to fetch ${url} after ${maxRetries} attempts: ${error.message}`);
      }

      // Wait before retry with exponential backoff
      const delayMs = RETRY_DELAYS[attempt - 1];
      console.warn(`[RETRY WAIT] ${url} - waiting ${delayMs}ms before retry`);
      await sleep(delayMs);
    }
  }
}

/**
 * Fetch with AbortController timeout
 * @param {string} url - URL to fetch
 * @param {Object} options - Fetch options
 * @returns {Promise<any>} - Parsed JSON response
 * @throws {Error} - If request times out or fails
 */
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Get cache key from URL
 * @param {string} url - URL to cache
 * @returns {string} - Cache key (hashed URL)
 */
function getCacheKey(url) {
  // Simple hash: use URL as key, sanitize for filename
  return url.replace(/[^a-zA-Z0-9]/g, '_');
}

/**
 * Get cached data if TTL is still valid
 * @param {string} cacheKey - Cache key
 * @returns {Promise<Object|null>} - Cached data with TTL info or null if expired/missing
 */
async function getCachedData(cacheKey) {
  try {
    await ensureDir(CACHE_DIR);
    const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);

    const cached = await readJsonFile(cacheFile);

    // Check if cache is still valid (TTL not expired)
    const now = Date.now();
    const age = now - cached.timestamp;

    if (age > CACHE_TTL) {
      console.log(`[CACHE EXPIRED] ${cacheKey} (age: ${age}ms)`);
      return null;
    }

    console.log(`[CACHE VALID] ${cacheKey} (age: ${age}ms, TTL: ${CACHE_TTL}ms)`);
    return cached;
  } catch {
    // Cache file doesn't exist or is invalid
    return null;
  }
}

/**
 * Cache data with timestamp
 * @param {string} cacheKey - Cache key
 * @param {any} data - Data to cache
 * @returns {Promise<void>}
 */
async function cacheData(cacheKey, data) {
  try {
    await ensureDir(CACHE_DIR);
    const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);

    const cacheEntry = {
      timestamp: Date.now(),
      ttl: CACHE_TTL,
      data,
    };

    await atomicWrite(cacheFile, cacheEntry);
    console.log(`[CACHE STORED] ${cacheKey}`);
  } catch (error) {
    console.warn(`[CACHE STORE ERROR] ${cacheKey}:`, error.message);
    // Don't throw, just warn
  }
}

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Clear specific cache entry
 * @param {string} cacheKey - Cache key to clear
 * @returns {Promise<void>}
 */
export async function clearCache(cacheKey) {
  try {
    const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`);
    await fs.unlink(cacheFile);
    console.log(`[CACHE CLEARED] ${cacheKey}`);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`[CACHE CLEAR ERROR] ${cacheKey}:`, error.message);
    }
  }
}

/**
 * Clear all cache
 * @returns {Promise<void>}
 */
export async function clearAllCache() {
  try {
    const files = await fs.readdir(CACHE_DIR);
    for (const file of files) {
      if (file.endsWith('.json')) {
        await fs.unlink(path.join(CACHE_DIR, file));
      }
    }
    console.log('[CACHE CLEARED] All cache entries');
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[CACHE CLEAR ERROR]:', error.message);
    }
  }
}
