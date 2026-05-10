import fs from 'fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import * as itemService from '../../src/services/items.js';
import { DATA_BACKUPS_DIR, getBackupFilePath } from '../../src/utils/file.js';

let app;

function makeMultipartPayload({ filename, contentType, content }) {
  const boundary = '----vitest-boundary';
  const chunks = [
    Buffer.from(`--${boundary}\r\n`),
    Buffer.from(`Content-Disposition: form-data; name="file"; filename="${filename}"\r\n`),
    Buffer.from(`Content-Type: ${contentType}\r\n\r\n`),
    Buffer.isBuffer(content) ? content : Buffer.from(content),
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ];

  return {
    headers: {
      'content-type': `multipart/form-data; boundary=${boundary}`,
    },
    payload: Buffer.concat(chunks),
  };
}

async function registerAndLogin() {
  const email = `user-${Date.now()}@test.dev`;
  const password = 'password123';

  await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password },
  });

  const loginRes = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password },
  });

  const body = loginRes.json();
  const cookies = loginRes.headers['set-cookie'];

  return {
    accessToken: body.accessToken,
    cookie: Array.isArray(cookies) ? cookies.map((c) => c.split(';')[0]).join('; ') : cookies,
  };
}

async function createBookWithAuth(accessToken, payload = {}) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/items',
    headers: {
      authorization: `Bearer ${accessToken}`,
    },
    payload: {
      title: 'Dune',
      author: 'Frank Herbert',
      year: 1965,
      ...payload,
    },
  });

  return res.json().book;
}

describe('integration/api', () => {
  beforeAll(async () => {
    try {
      app = await buildApp({
        envFilePath: '.env.test',
        runStartupBackup: false,
        setupProcessHandlers: false,
        logger: false,
      });

      await app.ready();

      await app.mysql.query(`
        CREATE TABLE IF NOT EXISTS users (
          id int unsigned AUTO_INCREMENT PRIMARY KEY,
          email varchar(255) NOT NULL UNIQUE,
          password varchar(255) NOT NULL
        )
      `);

      await app.mysql.query(`
        CREATE TABLE IF NOT EXISTS books (
          id int unsigned AUTO_INCREMENT PRIMARY KEY,
          title varchar(255) NOT NULL,
          author varchar(255) NOT NULL,
          year int NOT NULL,
          genre_id int NULL,
          image varchar(255) NULL
        )
      `);
    } catch (error) {
      if (
        error.message?.includes('ECONNREFUSED') ||
        error.message?.includes('connect ECONNREFUSED') ||
        error.code === 'ECONNREFUSED'
      ) {
        throw new Error(
          'Cannot connect to MySQL or Redis. Start them with: docker compose up -d mysql redis',
        );
      }
      throw error;
    }
  });

  beforeEach(async () => {
    vi.restoreAllMocks();

    await app.mysql.query('SET FOREIGN_KEY_CHECKS = 0');
    await app.mysql.query('TRUNCATE TABLE books');
    await app.mysql.query('TRUNCATE TABLE users');
    await app.mysql.query('SET FOREIGN_KEY_CHECKS = 1');
    await app.redis.flushdb();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('checks health endpoints and protected admin details', async () => {
    const healthV1 = await app.inject({ method: 'GET', url: '/api/v1/health' });
    const healthV2 = await app.inject({ method: 'GET', url: '/api/v2/health' });
    const detailsDenied = await app.inject({ method: 'GET', url: '/api/v1/health/details' });
    const detailsAllowed = await app.inject({
      method: 'GET',
      url: '/api/v2/health/details',
      headers: { 'x-api-key': process.env.ADMIN_API_KEY },
    });

    expect(healthV1.statusCode).toBe(200);
    expect(healthV2.statusCode).toBe(200);
    expect(detailsDenied.statusCode).toBe(401);
    expect(detailsAllowed.statusCode).toBe(200);
    expect(detailsAllowed.json()).toMatchObject({ status: 'ok' });
  });

  it('executes auth flow register -> login -> refresh -> logout', async () => {
    const email = 'auth@test.dev';
    const password = 'password123';

    const registerRes = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password },
    });
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    });

    const cookieHeader = loginRes.headers['set-cookie'];
    const refreshCookie = Array.isArray(cookieHeader)
      ? cookieHeader.map((c) => c.split(';')[0]).join('; ')
      : cookieHeader;

    const refreshRes = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      headers: { cookie: refreshCookie },
    });

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: {
        authorization: `Bearer ${loginRes.json().accessToken}`,
      },
    });

    expect(registerRes.statusCode).toBe(201);
    expect(loginRes.statusCode).toBe(200);
    expect(refreshRes.statusCode).toBe(200);
    expect(refreshRes.json()).toHaveProperty('accessToken');
    expect(logoutRes.statusCode).toBe(204);
  });

  it('handles auth validation and duplicate users', async () => {
    const badRegister = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'broken', password: '123' },
    });

    const first = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'dup@test.dev', password: 'password123' },
    });

    const second = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'dup@test.dev', password: 'password123' },
    });

    expect(first.statusCode).toBe(201);
    expect(badRegister.statusCode).toBe(400);
    expect(second.statusCode).toBe(409);
  });

  it('enforces jwt for protected item routes and supports full CRUD', async () => {
    const unauthorized = await app.inject({
      method: 'POST',
      url: '/api/v1/items',
      payload: { title: 'No Auth', author: 'X' },
    });

    const { accessToken } = await registerAndLogin();

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/items',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { title: 'Book 1', author: 'Author', year: 1999 },
    });

    const createdBook = created.json().book;

    const listed = await app.inject({ method: 'GET', url: '/api/v1/items?author=Author' });
    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/items/${createdBook.id}`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { title: 'Book 1 Updated' },
    });
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/v1/items/${createdBook.id}`,
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(unauthorized.statusCode).toBe(401);
    expect(created.statusCode).toBe(201);
    expect(listed.statusCode).toBe(200);
    expect(listed.json().total).toBe(1);
    expect(patched.statusCode).toBe(200);
    expect(deleted.statusCode).toBe(200);
  });

  it('returns 404 for missing details item and supports enriched details', async () => {
    const notFound = await app.inject({ method: 'GET', url: '/api/v1/items/999/details' });

    const { accessToken } = await registerAndLogin();
    const createdBook = await createBookWithAuth(accessToken, { genreId: 5 });

    vi.spyOn(itemService, 'getItemWithReferences').mockResolvedValue({
      ...createdBook,
      genre: 'Fantasy',
    });

    const found = await app.inject({ method: 'GET', url: `/api/v1/items/${createdBook.id}/details` });

    expect(notFound.statusCode).toBe(404);
    expect(found.statusCode).toBe(200);
    expect(found.json()).toMatchObject({ id: createdBook.id, genre: 'Fantasy' });
  });

  it('exports csv and streams ndjson', async () => {
    const { accessToken } = await registerAndLogin();
    await createBookWithAuth(accessToken, { title: 'Exported', author: 'E' });

    const exportRes = await app.inject({ method: 'GET', url: '/api/v1/items/export' });
    const streamRes = await app.inject({ method: 'GET', url: '/api/v1/items/stream' });

    expect(exportRes.statusCode).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.body).toContain('id,title,author');

    expect(streamRes.statusCode).toBe(200);
    expect(streamRes.headers['content-type']).toContain('application/x-ndjson');
    expect(streamRes.body).toContain('"title":"Exported"');
  });

  it('imports json records and uploads png image', async () => {
    const { accessToken } = await registerAndLogin();

    const importBody = makeMultipartPayload({
      filename: 'books.json',
      contentType: 'application/json',
      content: JSON.stringify([{ title: 'Imported', author: 'I', year: 2001 }]),
    });

    const importRes = await app.inject({
      method: 'POST',
      url: '/api/v1/items/import',
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...importBody.headers,
      },
      payload: importBody.payload,
    });

    const created = await createBookWithAuth(accessToken, { title: 'Image Book' });
    const pngBuffer = Buffer.from('89504e470d0a1a0a', 'hex');
    const imageBody = makeMultipartPayload({
      filename: 'cover.png',
      contentType: 'image/png',
      content: pngBuffer,
    });

    const uploadRes = await app.inject({
      method: 'POST',
      url: `/api/v1/items/${created.id}/image`,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...imageBody.headers,
      },
      payload: imageBody.payload,
    });

    expect(importRes.statusCode).toBe(201);
    expect(importRes.json()).toMatchObject({ imported: 1, rejected: 0 });
    expect(uploadRes.statusCode).toBe(200);
    expect(uploadRes.json().book.image).toContain(`/uploads/${created.id}/image.png`);
  });

  it('serves backup file by timestamp for authorized admin', async () => {
    const timestamp = `test-${Date.now()}`;
    const backupPath = getBackupFilePath(timestamp);

    await fs.mkdir(DATA_BACKUPS_DIR, { recursive: true });
    await fs.writeFile(backupPath, Buffer.from('test-backup'));

    const forbidden = await app.inject({
      method: 'GET',
      url: `/api/v1/backups/${timestamp}`,
    });

    const ok = await app.inject({
      method: 'GET',
      url: `/api/v1/backups/${timestamp}`,
      headers: { 'x-api-key': process.env.ADMIN_API_KEY },
    });

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/backups/no-such-backup',
      headers: { 'x-api-key': process.env.ADMIN_API_KEY },
    });

    expect(forbidden.statusCode).toBe(401);
    expect(ok.statusCode).toBe(200);
    expect(ok.headers['content-type']).toContain('application/gzip');
    expect(missing.statusCode).toBe(404);

    await fs.unlink(backupPath);
  });

  it('handles github analytics endpoints (v1 and v2) positive and negative', async () => {
    const v1Missing = await app.inject({ method: 'GET', url: '/api/v1/github/shared-repos' });
    const v2BadFormat = await app.inject({
      method: 'GET',
      url: '/api/v2/github/shared-repos?repo=bad-format',
    });

    vi.spyOn(itemService, 'findSharedReposV1').mockResolvedValue([
      { repository: 'owner/other', sharedContributors: 3 },
    ]);
    vi.spyOn(itemService, 'findSharedReposV2').mockResolvedValue([
      { repository: 'owner/new', sharedContributors: 2 },
    ]);

    const v1Ok = await app.inject({
      method: 'GET',
      url: '/api/v1/github/shared-repos?repo=owner/repo',
    });
    const v2Ok = await app.inject({
      method: 'GET',
      url: '/api/v2/github/shared-repos?repo=owner/repo',
    });

    expect(v1Missing.statusCode).toBe(400);
    expect(v2BadFormat.statusCode).toBe(400);
    expect(v1Ok.statusCode).toBe(200);
    expect(v1Ok.json()).toMatchObject({ count: 1 });
    expect(v2Ok.statusCode).toBe(200);
    expect(v2Ok.json()).toMatchObject({ count: 1 });
  });

  it('returns paginated data on v2/items and caps invalid query values', async () => {
    vi.spyOn(itemService, 'getItemsWithPagination').mockResolvedValue({
      items: [{ id: 1, title: 'P', image: null }],
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    });

    const res = await app.inject({ method: 'GET', url: '/api/v2/items?page=-1&limit=1000' });

    expect(itemService.getItemsWithPagination).toHaveBeenCalledWith(1, 100);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  });
});
