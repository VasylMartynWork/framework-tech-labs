/**
 * Items Controller
 * Handles pagination, and integration with external services
 */

import * as itemService from '#services/items';
import * as bookService from '#services/books';
import { buildImageUrl } from '#utils/file';
import { MESSAGES } from '#constants';
import { Readable, PassThrough } from 'stream';
import { pipeline } from 'stream/promises';
import { NdjsonTransform } from '../transforms/ndjson.transform.js';

/**
 * GET /api/v2/items - Get items with pagination
 * Query parameters: ?page=1&limit=10
 * Returns paginated data with metadata
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function getItemsPaginated(request, reply) {
  try {
    const page = Math.max(1, parseInt(request.query.page || 1, 10));
    const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || 10, 10)));

    const result = await itemService.getItemsWithPagination(page, limit);

    // Convert image paths to full URLs
    const itemsWithUrls = result.items.map((item) => ({
      ...item,
      image: buildImageUrl(item.image, request),
    }));

    return reply.code(200).send({
      data: itemsWithUrls,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    request.server.log.error(error, 'Error fetching paginated items');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * GET /api/v1/github/shared-repos - Get shared repositories (REST API version)
 * Query parameter: ?repo=owner/repo
 * Returns 5 repositories with most shared contributors
 * Implementation uses REST API only
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function getSharedReposV1(request, reply) {
  try {
    const { repo } = request.query;

    if (!repo) {
      return reply.code(400).send({
        error: 'Missing required query parameter: repo (format: owner/repo)',
      });
    }

    if (!repo.includes('/')) {
      return reply.code(400).send({
        error: 'Invalid repo format. Use: owner/repo',
      });
    }

    const sharedRepos = await itemService.findSharedReposV1(repo);

    return reply.code(200).send({
      requestedRepo: repo,
      version: 'v1 (REST API)',
      sharedRepos,
      count: sharedRepos.length,
    });
  } catch (error) {
    request.server.log.error(error, 'Error fetching shared repos v1');

    if (error.message.includes('not found')) {
      return reply.code(404).send({
        error: 'Repository not found',
      });
    }

    if (error.message.includes('rate limit')) {
      return reply.code(429).send({
        error: 'GitHub API rate limit exceeded',
      });
    }

    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * GET /api/v2/github/shared-repos - Get shared repositories (GraphQL version)
 * Query parameter: ?repo=owner/repo
 * Returns 5 repositories with most shared contributors
 * Implementation can use REST or GraphQL API
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function getSharedReposV2(request, reply) {
  try {
    const { repo } = request.query;

    if (!repo) {
      return reply.code(400).send({
        error: 'Missing required query parameter: repo (format: owner/repo)',
      });
    }

    if (!repo.includes('/')) {
      return reply.code(400).send({
        error: 'Invalid repo format. Use: owner/repo',
      });
    }

    const sharedRepos = await itemService.findSharedReposV2(repo);

    return reply.code(200).send({
      requestedRepo: repo,
      version: 'v2 (GraphQL API)',
      sharedRepos,
      count: sharedRepos.length,
    });
  } catch (error) {
    request.server.log.error(error, 'Error fetching shared repos v2');

    if (error.message.includes('not found')) {
      return reply.code(404).send({
        error: 'Repository not found',
      });
    }

    if (error.message.includes('rate limit')) {
      return reply.code(429).send({
        error: 'GitHub API rate limit exceeded',
      });
    }

    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}

/**
 * GET /api/v1/items/stream - stream records in NDJSON format
 * Sends each record as soon as it is read and transformed
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function streamItems(request, reply) {
  try {
    async function* withImageUrls() {
      for await (const item of bookService.streamBooks()) {
        yield {
          ...item,
          image: buildImageUrl(item.image, request),
        };
      }
    }

    const source = Readable.from(withImageUrls());
    const output = new PassThrough();

    pipeline(source, new NdjsonTransform(), output).catch((error) => {
      request.server.log.error(error, 'Error streaming NDJSON items');
      output.destroy(error);
    });

    reply.type('application/x-ndjson');
    return reply.send(output);
  } catch (error) {
    request.server.log.error(error, 'Error preparing NDJSON stream');
    return reply.code(500).send({
      error: MESSAGES.INTERNAL_ERROR,
    });
  }
}
