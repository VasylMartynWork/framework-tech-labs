/**
 * Fetch Utility with Retry Logic, Timeout, and Caching
 * Provides robust HTTP requests with exponential backoff and Redis-based caching
 */

import { REDIS_KEYS, REDIS_TTLS, getReferenceGenresCacheKey } from '#constants';

const RETRY_DELAYS = [1000, 2000, 4000]; // 1s, 2s, 4s delays
const TIMEOUT = 5000; // 5 seconds

/**
 * Fetch with retry logic, timeout, and caching
 * Attempts 3 times with exponential backoff and checks cache first
 * @param {string} url - URL to fetch
 * @param {Object} options - Additional fetch options
 * @param {Object} redis - Redis client used for caching
 * @returns {Promise<any>} - Parsed JSON response
 * @throws {Error} - If all retries fail and no cache available
 */
export async function fetchWithRetryAndCache(url, options = {}, redis) {
  const cacheKey = getReferenceGenresCacheKey(url);
  const cachedData = await getCachedData(redis, cacheKey);

  // Return cached data if available and TTL is valid
  if (cachedData) {
    console.log(`[CACHE HIT] ${url}`);
    return cachedData;
  }

  // Try to fetch with retry logic
  const maxRetries = RETRY_DELAYS.length + 1; // 3 retries + 1 initial attempt = 4 total

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[FETCH] ${url} (attempt ${attempt}/${maxRetries})`);

      const data = await fetchWithTimeout(url, options);

      // Cache successful response
      await cacheData(redis, cacheKey, data);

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
/**
 * Get cached data if TTL is still valid
 * @param {Object} redis - Redis client
 * @param {string} cacheKey - Cache key
 * @returns {Promise<Object|null>} - Cached data with TTL info or null if expired/missing
 */
async function getCachedData(redis, cacheKey) {
  try {
    if (!redis) {
      return null;
    }

    const cached = await redis.get(cacheKey);
    if (!cached) {
      return null;
    }

    console.log(`[CACHE VALID] ${cacheKey}`);
    return JSON.parse(cached).data;
  } catch {
    return null;
  }
}

/**
 * Cache data with timestamp
 * @param {Object} redis - Redis client
 * @param {string} cacheKey - Cache key
 * @param {any} data - Data to cache
 * @returns {Promise<void>}
 */
async function cacheData(redis, cacheKey, data) {
  try {
    const cacheEntry = {
      data,
    };

    if (!redis) {
      return;
    }

    await redis.set(
      cacheKey,
      JSON.stringify(cacheEntry),
      'EX',
      REDIS_TTLS.REFERENCE_GENRES_SECONDS,
    );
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
 * @param {Object} redis - Redis client
 * @param {string} cacheKey - Cache key to clear
 * @returns {Promise<void>}
 */
export async function clearCache(redis, cacheKey) {
  try {
    if (!redis) {
      return;
    }

    await redis.del(cacheKey);
    console.log(`[CACHE CLEARED] ${cacheKey}`);
  } catch (error) {
    console.warn(`[CACHE CLEAR ERROR] ${cacheKey}:`, error.message);
  }
}

/**
 * Clear all cache
 * @param {Object} redis - Redis client
 * @returns {Promise<void>}
 */
export async function clearAllCache(redis) {
  try {
    if (!redis) {
      return;
    }

    const keys = await collectKeys(redis, `${REDIS_KEYS.REFERENCE_GENRES_PREFIX}:*`);

    if (keys.length > 0) {
      await redis.del(...keys);
    }

    console.log('[CACHE CLEARED] All cache entries');
  } catch (error) {
    console.warn('[CACHE CLEAR ERROR]:', error.message);
  }
}

async function collectKeys(redis, pattern) {
  const collectedKeys = [];
  let cursor = '0';

  do {
    const [nextCursor, batchKeys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    collectedKeys.push(...batchKeys);
  } while (cursor !== '0');

  return collectedKeys;
}
