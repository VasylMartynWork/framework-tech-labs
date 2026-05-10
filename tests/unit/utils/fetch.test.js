import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchWithRetryAndCache,
  clearCache,
  clearAllCache,
} from '../../../src/utils/fetch.js';
import { getReferenceGenresCacheKey } from '../../../src/constants/index.js';

describe('utils/fetch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('returns cached data without network request', async () => {
    const url = 'https://example.dev/genres';
    const redis = {
      get: vi.fn().mockResolvedValue(JSON.stringify({ data: [{ id: 1 }] })),
      set: vi.fn(),
    };

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchWithRetryAndCache(url, {}, redis);

    expect(result).toEqual([{ id: 1 }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stores successful fetch result in cache with ttl', async () => {
    const url = 'https://example.dev/genres';
    const redis = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => [{ id: 2, name: 'Drama' }],
      }),
    );

    const result = await fetchWithRetryAndCache(url, {}, redis);

    expect(result).toEqual([{ id: 2, name: 'Drama' }]);
    expect(redis.set).toHaveBeenCalledTimes(1);
  });

  it('retries failed fetch attempts and then throws', async () => {
    const url = 'https://example.dev/unstable';
    const redis = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn(),
    };

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const pendingPromise = fetchWithRetryAndCache(url, {}, redis);
    pendingPromise.catch(() => {
      // suppress unhandled rejection
    });
    await vi.advanceTimersByTimeAsync(8000);

    await expect(pendingPromise).rejects.toThrow('Failed to fetch https://example.dev/unstable after 4 attempts');
  });

  it('clears a specific cache key', async () => {
    const redis = {
      del: vi.fn().mockResolvedValue(1),
    };

    await clearCache(redis, 'cache:key');
    expect(redis.del).toHaveBeenCalledWith('cache:key');
  });

  it('clearAllCache removes all discovered keys', async () => {
    const sampleKey = getReferenceGenresCacheKey('https://example.dev/genres');

    const redis = {
      scan: vi.fn().mockResolvedValueOnce(['0', [sampleKey]]),
      del: vi.fn().mockResolvedValue(1),
    };

    await clearAllCache(redis);

    expect(redis.del).toHaveBeenCalledWith(sampleKey);
  });
});
