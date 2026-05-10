import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repositoryMock, fetchWithRetryAndCacheMock } = vi.hoisted(() => ({
  repositoryMock: {
    findAll: vi.fn(),
  },
  fetchWithRetryAndCacheMock: vi.fn(),
}));

vi.mock('#repositories/books', () => repositoryMock);
vi.mock('#utils/fetch', () => ({
  fetchWithRetryAndCache: fetchWithRetryAndCacheMock,
}));

import {
  initItemsService,
  getItemsWithPagination,
  getItemWithReferences,
  invalidateItemsCache,
  findSharedReposV1,
  findSharedReposV2,
} from '../../../src/services/items.js';

describe('services/items', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires init before using exported wrappers', async () => {
    vi.resetModules();
    const itemsModule = await import('../../../src/services/items.js');

    await expect(itemsModule.getItemsWithPagination()).rejects.toThrow(
      'Items service is not initialized. Call initItemsService() first.',
    );
  });

  it('returns paginated items and enriches genres', async () => {
    const redis = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
    };

    repositoryMock.findAll.mockResolvedValue([
      { id: 1, title: 'A', genreId: 2 },
      { id: 2, title: 'B', genreId: 9 },
    ]);
    fetchWithRetryAndCacheMock.mockResolvedValue([{ id: 2, name: 'Sci-Fi' }]);

    initItemsService({ redis });

    const result = await getItemsWithPagination(1, 1);

    expect(result).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
    expect(result.items[0]).toMatchObject({ id: 1, genre: 'Sci-Fi' });
    expect(redis.set).toHaveBeenCalledTimes(1);
  });

  it('reads paginated result from cache when present', async () => {
    const cached = {
      items: [{ id: 3, genre: 'Cached' }],
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    };

    const redis = {
      get: vi.fn().mockResolvedValue(JSON.stringify(cached)),
      set: vi.fn(),
    };

    initItemsService({ redis });

    const result = await getItemsWithPagination(1, 10);

    expect(result).toEqual(cached);
    expect(repositoryMock.findAll).not.toHaveBeenCalled();
  });

  it('invalidates all v2 cache keys via redis scan', async () => {
    const redis = {
      scan: vi
        .fn()
        .mockResolvedValueOnce(['111', ['cache:items:v2:1', 'cache:items:v2:2']])
        .mockResolvedValueOnce(['0', ['cache:items:v2:3']]),
      del: vi.fn().mockResolvedValue(3),
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn(),
    };

    initItemsService({ redis });
    await invalidateItemsCache();

    expect(redis.del).toHaveBeenCalledWith('cache:items:v2:1', 'cache:items:v2:2', 'cache:items:v2:3');
  });

  it('getItemWithReferences enriches a single item', async () => {
    const redis = { get: vi.fn().mockResolvedValue(null), set: vi.fn().mockResolvedValue('OK') };
    fetchWithRetryAndCacheMock.mockResolvedValue([{ id: 8, name: 'Fantasy' }]);
    initItemsService({ redis });

    const enriched = await getItemWithReferences(1, { id: 1, genreId: 8 });

    expect(enriched.genre).toBe('Fantasy');
  });

  it('findSharedReposV1 throws not found for non-array contributors payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ message: 'not array' }),
      }),
    );

    await expect(findSharedReposV1('owner/repo')).rejects.toThrow('Repository not found');
  });

  it('findSharedReposV2 returns sorted shared repos', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [{ login: 'alice' }, { login: 'bob' }],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            name: 'repo',
            full_name: 'owner/repo',
            html_url: 'x',
            stargazers_count: 10,
            language: 'js',
            updated_at: '2025-01-01',
          },
          {
            name: 'repo2',
            full_name: 'owner/repo2',
            html_url: 'y',
            stargazers_count: 20,
            language: 'ts',
            updated_at: '2025-01-02',
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [{ login: 'alice' }],
      });

    vi.stubGlobal('fetch', fetchMock);

    const repos = await findSharedReposV2('owner/repo');

    expect(repos).toHaveLength(1);
    expect(repos[0]).toMatchObject({ repository: 'owner/repo2', sharedContributors: 1 });
  });
});
