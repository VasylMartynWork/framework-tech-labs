import { beforeEach, describe, expect, it, vi } from 'vitest';

const { repositoryMock, ensureDirMock, writeFileMock } = vi.hoisted(() => ({
  repositoryMock: {
    findAll: vi.fn(),
    findByAuthor: vi.fn(),
    streamAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  ensureDirMock: vi.fn(),
  writeFileMock: vi.fn(),
}));

vi.mock('#repositories/books', () => repositoryMock);
vi.mock('#utils/file', () => ({
  ensureDir: ensureDirMock,
  UPLOADS_DIR: '/tmp/uploads',
}));
vi.mock('fs/promises', () => ({
  writeFile: writeFileMock,
}));

import {
  getAllBooks,
  streamBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  saveBookImage,
} from '../../../src/services/books.js';

describe('services/books', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getAllBooks delegates to findAll when no filters are provided', async () => {
    repositoryMock.findAll.mockResolvedValue([{ id: 1 }]);

    const books = await getAllBooks();

    expect(repositoryMock.findAll).toHaveBeenCalledTimes(1);
    expect(repositoryMock.findByAuthor).not.toHaveBeenCalled();
    expect(books).toEqual([{ id: 1 }]);
  });

  it('getAllBooks delegates to findByAuthor for author filter', async () => {
    repositoryMock.findByAuthor.mockResolvedValue([{ id: 2 }]);

    const books = await getAllBooks({ author: 'Asimov' });

    expect(repositoryMock.findByAuthor).toHaveBeenCalledWith('Asimov');
    expect(books).toEqual([{ id: 2 }]);
  });

  it('streamBooks returns repository stream generator', async () => {
    async function* generator() {
      yield { id: 1 };
    }

    repositoryMock.streamAll.mockReturnValue(generator());

    const stream = streamBooks();
    const items = [];
    for await (const item of stream) {
      items.push(item);
    }

    expect(items).toEqual([{ id: 1 }]);
  });

  it('createBook rejects year in the future', async () => {
    await expect(createBook({ title: 'A', author: 'B', year: new Date().getFullYear() + 1 })).rejects
      .toThrow('Year cannot be in the future');
  });

  it('updateBook returns null for missing entity', async () => {
    repositoryMock.findById.mockResolvedValue(null);

    const result = await updateBook(10, { title: 'new' });

    expect(result).toBeNull();
    expect(repositoryMock.update).not.toHaveBeenCalled();
  });

  it('updateBook validates future year', async () => {
    repositoryMock.findById.mockResolvedValue({ id: 1 });

    await expect(updateBook(1, { year: new Date().getFullYear() + 1 })).rejects.toThrow(
      'Year cannot be in the future',
    );
  });

  it('deleteBook delegates to repository remove', async () => {
    repositoryMock.remove.mockResolvedValue(true);

    await expect(deleteBook(5)).resolves.toBe(true);
    expect(repositoryMock.remove).toHaveBeenCalledWith(5);
  });

  it('saveBookImage stores file in uploads folder and returns relative path', async () => {
    const imageBuffer = Buffer.from('image-data');

    const result = await saveBookImage(42, imageBuffer, 'png');

    expect(ensureDirMock).toHaveBeenCalledWith('/tmp/uploads/42');
    expect(writeFileMock).toHaveBeenCalledWith('/tmp/uploads/42/image.png', imageBuffer);
    expect(result).toBe('/42/image.png');
  });

  it('getBookById delegates to repository lookup', async () => {
    repositoryMock.findById.mockResolvedValue({ id: 12 });

    await expect(getBookById(12)).resolves.toEqual({ id: 12 });
    expect(repositoryMock.findById).toHaveBeenCalledWith(12);
  });
});
