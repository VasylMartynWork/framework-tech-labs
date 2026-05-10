import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { atomicWrite, readJsonFile, listDirs, buildImageUrl } from '../../../src/utils/file.js';

describe('utils/file', () => {
  it('atomicWrite persists json content and can be read back', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ft-file-'));
    const target = path.join(root, 'nested', 'data.json');

    await atomicWrite(target, { ok: true, count: 3 });

    const loaded = await readJsonFile(target);
    expect(loaded).toEqual({ ok: true, count: 3 });
  });

  it('readJsonFile throws explicit error for missing file', async () => {
    await expect(readJsonFile('/tmp/no-such-file.json')).rejects.toThrow('File not found');
  });

  it('listDirs returns only directory names', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ft-list-'));
    await fs.mkdir(path.join(root, 'a'));
    await fs.mkdir(path.join(root, 'b'));
    await fs.writeFile(path.join(root, 'note.txt'), 'x', 'utf-8');

    const dirs = await listDirs(root);
    expect(dirs.sort()).toEqual(['a', 'b']);
  });

  it('buildImageUrl builds a full uploads url', () => {
    const request = {
      hostname: 'example.local',
      getEnvs: () => ({ PORT: '4300' }),
    };

    expect(buildImageUrl('/7/image.jpg', request)).toBe('http://example.local:4300/uploads/7/image.jpg');
    expect(buildImageUrl(null, request)).toBeNull();
  });
});
