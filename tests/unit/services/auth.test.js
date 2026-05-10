import { beforeEach, describe, expect, it, vi } from 'vitest';

const { hashMock, verifyMock, eqMock } = vi.hoisted(() => ({
  hashMock: vi.fn(),
  verifyMock: vi.fn(),
  eqMock: vi.fn((field, value) => ({ field, value })),
}));

vi.mock('argon2', () => ({
  hash: hashMock,
  verify: verifyMock,
}));

vi.mock('drizzle-orm', () => ({
  eq: eqMock,
}));

import {
  hashPassword,
  verifyPassword,
  createUser,
  findUserByEmail,
  authenticateUser,
} from '../../../src/services/auth.js';

describe('services/auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hashPassword returns a hash for valid input', async () => {
    hashMock.mockResolvedValue('hashed-value');

    await expect(hashPassword('secret')).resolves.toBe('hashed-value');
    expect(hashMock).toHaveBeenCalledWith('secret');
  });

  it('hashPassword wraps argon errors with service context', async () => {
    hashMock.mockRejectedValue(new Error('argon failed'));

    await expect(hashPassword('secret')).rejects.toThrow('Failed to hash password: argon failed');
  });

  it('verifyPassword returns boolean from argon verify', async () => {
    verifyMock.mockResolvedValue(true);

    await expect(verifyPassword('secret', 'hash')).resolves.toBe(true);
    expect(verifyMock).toHaveBeenCalledWith('hash', 'secret');
  });

  it('createUser hashes password and persists user', async () => {
    hashMock.mockResolvedValue('hashed-password');

    const valuesMock = vi.fn().mockResolvedValue({ insertId: 99 });
    const insertMock = vi.fn().mockReturnValue({ values: valuesMock });
    const db = { insert: insertMock };
    const schema = { users: { tableName: 'users' } };

    const user = await createUser(db, { email: 'a@b.com', password: 'secret' }, schema);

    expect(insertMock).toHaveBeenCalledWith(schema.users);
    expect(valuesMock).toHaveBeenCalledWith({
      email: 'a@b.com',
      password: 'hashed-password',
    });
    expect(user).toEqual({ id: 99, email: 'a@b.com' });
  });

  it('createUser translates duplicate email errors to 409', async () => {
    hashMock.mockResolvedValue('hashed-password');

    const duplicate = new Error('duplicate');
    duplicate.code = 'ER_DUP_ENTRY';

    const db = {
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockRejectedValue(duplicate),
      }),
    };

    await expect(
      createUser(db, { email: 'a@b.com', password: 'secret' }, { users: {} }),
    ).rejects.toMatchObject({ statusCode: 409, message: 'Email already registered' });
  });

  it('findUserByEmail returns null when no rows found', async () => {
    const limitMock = vi.fn().mockResolvedValue([]);
    const whereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const db = { select: vi.fn().mockReturnValue({ from: fromMock }) };

    const result = await findUserByEmail(db, 'nobody@x.com', { users: { email: 'email_col' } });

    expect(eqMock).toHaveBeenCalledWith('email_col', 'nobody@x.com');
    expect(result).toBeNull();
  });

  it('authenticateUser throws 401 for unknown user', async () => {
    const limitMock = vi.fn().mockResolvedValue([]);
    const whereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const db = { select: vi.fn().mockReturnValue({ from: fromMock }) };

    await expect(authenticateUser(db, 'none@x.com', 'secret', { users: { email: 'email_col' } })).rejects
      .toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
  });

  it('authenticateUser throws 401 for invalid password', async () => {
    verifyMock.mockResolvedValue(false);

    const limitMock = vi.fn().mockResolvedValue([{ id: 1, email: 'a@b.com', password: 'hash' }]);
    const whereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const db = { select: vi.fn().mockReturnValue({ from: fromMock }) };

    await expect(authenticateUser(db, 'a@b.com', 'wrong', { users: { email: 'email_col' } })).rejects
      .toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
  });

  it('authenticateUser returns safe user payload for valid credentials', async () => {
    verifyMock.mockResolvedValue(true);

    const limitMock = vi.fn().mockResolvedValue([{ id: 7, email: 'u@test.dev', password: 'hash' }]);
    const whereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const db = { select: vi.fn().mockReturnValue({ from: fromMock }) };

    const user = await authenticateUser(db, 'u@test.dev', 'secret', { users: { email: 'email_col' } });

    expect(user).toEqual({ id: 7, email: 'u@test.dev' });
  });
});
