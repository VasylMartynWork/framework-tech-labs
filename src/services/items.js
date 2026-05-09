/**
 * Items Service
 * Handles business logic for items including pagination and external service integration
 */

import * as bookRepository from '#repositories/books';
import { REDIS_KEYS, REDIS_TTLS, getItemsV2CacheKey } from '#constants';
import { fetchWithRetryAndCache } from '#utils/fetch';

const EXTERNAL_SERVICE_URL = 'http://localhost:3001/genres';
const GITHUB_API_URL = 'https://api.github.com';

let itemsService = null;

function createItemsService({ redis }) {
  async function getItemsWithPagination(page = 1, limit = 10) {
    try {
      const cacheKey = getItemsV2CacheKey(page, limit);
      const cachedResult = await getJsonCache(redis, cacheKey);

      if (cachedResult) {
        return cachedResult;
      }

      const allItems = await bookRepository.findAll();

      const total = allItems.length;
      const totalPages = Math.ceil(total / limit);
      const start = (page - 1) * limit;
      const end = start + limit;

      const items = allItems.slice(start, end);

      const enrichedItems = await Promise.all(items.map((item) => enrichItemWithGenre(item)));

      const result = {
        items: enrichedItems,
        page,
        limit,
        total,
        totalPages,
      };

      await setJsonCache(redis, cacheKey, result, REDIS_TTLS.ITEMS_V2_SECONDS);

      return result;
    } catch (error) {
      console.error('Error fetching paginated items:', error.message);
      throw error;
    }
  }

  async function getItemWithReferences(itemId, item) {
    try {
      const enriched = await enrichItemWithGenre(item);
      return enriched;
    } catch (error) {
      console.error('Error fetching item references:', error.message);
      throw error;
    }
  }

  async function invalidateItemsCache() {
    try {
      if (!redis) {
        return;
      }

      const keys = await collectKeys(redis, REDIS_KEYS.ITEMS_V2_PATTERN);

      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      console.warn('Failed to invalidate items cache:', error.message);
    }
  }

  async function enrichItemWithGenre(item) {
    try {
      const response = await fetchWithRetryAndCache(EXTERNAL_SERVICE_URL, {}, redis);

      const genresList = Array.isArray(response) ? response : response.genres || [];

      if (!Array.isArray(genresList)) {
        console.warn('Invalid genre data format, returning item without genre');
        return {
          ...item,
          genre: null,
        };
      }

      const matchedGenre = genresList.find((g) => parseInt(g.id) === item.genreId);

      return {
        ...item,
        genre: matchedGenre ? matchedGenre.name : null,
      };
    } catch (error) {
      console.error('Error enriching item with genre:', error.message);
      return {
        ...item,
        genre: null,
      };
    }
  }

  async function getJsonCache(client, cacheKey) {
    try {
      if (!client) {
        return null;
      }

      const cached = await client.get(cacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      console.warn(`Failed to read items cache ${cacheKey}:`, error.message);
      return null;
    }
  }

  async function setJsonCache(client, cacheKey, value, ttlSeconds) {
    try {
      if (!client) {
        return;
      }

      await client.set(cacheKey, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      console.warn(`Failed to store items cache ${cacheKey}:`, error.message);
    }
  }

  async function collectKeys(client, pattern) {
    const collectedKeys = [];
    let cursor = '0';

    do {
      const [nextCursor, batchKeys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      collectedKeys.push(...batchKeys);
    } while (cursor !== '0');

    return collectedKeys;
  }

  return {
    getItemsWithPagination,
    getItemWithReferences,
    invalidateItemsCache,
  };
}

export function initItemsService(dependencies) {
  itemsService = createItemsService(dependencies);
  return itemsService;
}

function getItemsService() {
  if (!itemsService) {
    throw new Error('Items service is not initialized. Call initItemsService() first.');
  }

  return itemsService;
}

/**
 * Get items with pagination, enriched with genre names from external service
 * @param {number} page - Page number (1-based)
 * @param {number} limit - Items per page
 * @returns {Promise<Object>} - Paginated result with metadata and enriched items
 */
export async function getItemsWithPagination(page = 1, limit = 10) {
  return getItemsService().getItemsWithPagination(page, limit);
}

/**
 * Get item with external genre name enriched
 * Fetches genre information from external service and enriches item with genre name
 * @param {number} itemId - Item ID
 * @param {Object} item - Item object with genreId
 * @returns {Promise<Object>} - Item enriched with genre name
 */
export async function getItemWithReferences(itemId, item) {
  return getItemsService().getItemWithReferences(itemId, item);
}
export async function invalidateItemsCache() {
  return getItemsService().invalidateItemsCache();
}

/**
 * Find repositories with most shared contributors (REST API version)
 * Uses GitHub REST API to fetch data
 * @param {string} repoPath - Repository path (owner/repo)
 * @returns {Promise<Array>} - Repositories with most shared contributors
 */
export async function findSharedReposV1(repoPath) {
  try {
    // Fetch contributors of the main repository
    const [owner, repo] = repoPath.split('/');

    // Get all contributors of the main repo
    const contributorsUrl = `${GITHUB_API_URL}/repos/${owner}/${repo}/contributors?per_page=100`;
    const mainRepoContributors = await fetchGitHub(contributorsUrl);

    if (!Array.isArray(mainRepoContributors)) {
      throw new Error('Repository not found');
    }

    const mainContributorLogins = new Set(mainRepoContributors.map((c) => c.login));

    // Get owner's repositories
    const userReposUrl = `${GITHUB_API_URL}/users/${owner}/repos?per_page=100&sort=stars`;
    const userRepos = await fetchGitHub(userReposUrl);

    // For each repo, count shared contributors
    const reposWithSharedCount = [];

    for (const userRepo of userRepos) {
      if (userRepo.name === repo) continue; // Skip the main repo itself

      try {
        const repoContributorsUrl = `${GITHUB_API_URL}/repos/${userRepo.full_name}/contributors?per_page=100`;
        const repoContributors = await fetchGitHub(repoContributorsUrl);

        if (!Array.isArray(repoContributors)) continue;

        const sharedCount = repoContributors.filter((c) =>
          mainContributorLogins.has(c.login),
        ).length;

        if (sharedCount > 0) {
          reposWithSharedCount.push({
            repository: userRepo.full_name,
            url: userRepo.html_url,
            stars: userRepo.stargazers_count,
            sharedContributors: sharedCount,
            description: userRepo.description,
          });
        }
      } catch (err) {
        console.warn(`Failed to fetch contributors for ${userRepo.full_name}:`, err.message);
      }
    }

    // Sort by shared contributors count (descending) and return top 5
    return reposWithSharedCount
      .sort((a, b) => b.sharedContributors - a.sharedContributors)
      .slice(0, 5);
  } catch (error) {
    console.error('Error in findSharedReposV1:', error.message);
    throw error;
  }
}

/**
 * Find repositories with most shared contributors (GraphQL version)
 * Uses GitHub GraphQL API for more efficient queries
 * @param {string} repoPath - Repository path (owner/repo)
 * @returns {Promise<Array>} - Repositories with most shared contributors
 */
export async function findSharedReposV2(repoPath) {
  try {
    const [owner, repo] = repoPath.split('/');

    // GraphQL query could be used here for more efficient queries
    // For now, using REST API as fallback for simpler implementation
    // Get contributors
    const contributorsUrl = `${GITHUB_API_URL}/repos/${owner}/${repo}/contributors?per_page=100`;
    const mainRepoContributors = await fetchGitHub(contributorsUrl);

    if (!Array.isArray(mainRepoContributors)) {
      throw new Error('Repository not found');
    }

    const mainContributorLogins = new Set(mainRepoContributors.map((c) => c.login));

    // Get owner's repositories
    const userReposUrl = `${GITHUB_API_URL}/users/${owner}/repos?per_page=50&sort=updated`;
    const userRepos = await fetchGitHub(userReposUrl);

    if (!Array.isArray(userRepos)) {
      throw new Error('Failed to fetch user repositories');
    }

    // For each repo, count shared contributors
    const reposWithSharedCount = [];

    for (const userRepo of userRepos) {
      if (userRepo.name === repo) continue; // Skip the main repo itself

      try {
        const repoContributorsUrl = `${GITHUB_API_URL}/repos/${userRepo.full_name}/contributors?per_page=100`;
        const repoContributors = await fetchGitHub(repoContributorsUrl);

        if (!Array.isArray(repoContributors)) continue;

        const sharedCount = repoContributors.filter((c) =>
          mainContributorLogins.has(c.login),
        ).length;

        if (sharedCount > 0) {
          reposWithSharedCount.push({
            repository: userRepo.full_name,
            url: userRepo.html_url,
            stars: userRepo.stargazers_count,
            sharedContributors: sharedCount,
            language: userRepo.language,
            lastUpdated: userRepo.updated_at,
          });
        }
      } catch (err) {
        console.warn(`Failed to fetch contributors for ${userRepo.full_name}:`, err.message);
      }
    }

    // Sort by shared contributors count (descending) and return top 5
    return reposWithSharedCount
      .sort((a, b) => b.sharedContributors - a.sharedContributors)
      .slice(0, 5);
  } catch (error) {
    console.error('Error in findSharedReposV2:', error.message);
    throw error;
  }
}

/**
 * Fetch from GitHub API with error handling
 * @param {string} url - GitHub API URL
 * @returns {Promise<any>} - Response data
 */
async function fetchGitHub(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000); // 5 second timeout

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'Framework-Tech-API',
      },
      signal: controller.signal,
    });

    if (response.status === 403) {
      throw new Error('GitHub API rate limit exceeded');
    }

    if (response.status === 404) {
      throw new Error('GitHub repository not found');
    }

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
