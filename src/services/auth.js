/**
 * Authentication service
 *
 * Provides:
 * - Password hashing with argon2
 * - Password verification
 * - User registration and login handling
 */

import * as argon2 from 'argon2';
import { eq } from 'drizzle-orm';

/**
 * Hash a password using argon2
 * @param {string} password - Plain text password to hash
 * @returns {Promise<string>} Hashed password
 */
export async function hashPassword(password) {
  try {
    return await argon2.hash(password);
  } catch (error) {
    throw new Error(`Failed to hash password: ${error.message}`);
  }
}

/**
 * Verify a plain text password against a hash using argon2
 * @param {string} password - Plain text password to verify
 * @param {string} hash - Hashed password to compare against
 * @returns {Promise<boolean>} True if password matches, false otherwise
 */
export async function verifyPassword(password, hash) {
  try {
    return await argon2.verify(hash, password);
  } catch (error) {
    throw new Error(`Failed to verify password: ${error.message}`);
  }
}

/**
 * Create a new user with hashed password
 * @param {Object} db - Drizzle database instance
 * @param {Object} userData - User data {email, password}
 * @param {Object} schema - Database schema {users}
 * @returns {Promise<Object>} Created user data (without password)
 */
export async function createUser(db, userData, schema) {
  const { email, password } = userData;

  try {
    const hashedPassword = await hashPassword(password);

    const result = await db.insert(schema.users).values({
      email,
      password: hashedPassword,
    });

    return {
      id: result.insertId,
      email,
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const duplicateError = new Error('Email already registered');
      duplicateError.statusCode = 409;
      throw duplicateError;
    }
    throw error;
  }
}

/**
 * Find a user by email
 * @param {Object} db - Drizzle database instance
 * @param {string} email - User email
 * @param {Object} schema - Database schema {users}
 * @returns {Promise<Object|null>} User data or null if not found
 */
export async function findUserByEmail(db, email, schema) {
  const result = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);

  return result[0] || null;
}

/**
 * Authenticate user with email and password
 * @param {Object} db - Drizzle database instance
 * @param {string} email - User email
 * @param {string} password - Plain text password
 * @param {Object} schema - Database schema {users}
 * @returns {Promise<Object>} Authenticated user data (without password)
 */
export async function authenticateUser(db, email, password, schema) {
  const user = await findUserByEmail(db, email, schema);

  if (!user) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await verifyPassword(password, user.password);

  if (!isPasswordValid) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  return {
    id: user.id,
    email: user.email,
  };
}
