/**
 * Authentication Service
 *
 * Provides password hashing and verification using argon2
 * Manages user registration and login operations
 */

import * as argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import { users } from '../db/schema.js';

/**
 * Hash a password using argon2
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
export async function hashPassword(password) {
  try {
    const hash = await argon2.hash(password, {
      type: argon2.argon2i,
      memoryCost: 2 ** 16, // 64MB
      timeCost: 3,
      parallelism: 1,
    });
    return hash;
  } catch (error) {
    throw new Error(`Password hashing failed: ${error.message}`);
  }
}

/**
 * Verify a password against its hash
 * @param {string} hash - Previously hashed password
 * @param {string} password - Plain text password to verify
 * @returns {Promise<boolean>} - True if password matches, false otherwise
 */
export async function verifyPassword(hash, password) {
  try {
    const isValid = await argon2.verify(hash, password);
    return isValid;
  } catch (error) {
    throw new Error(`Password verification failed: ${error.message}`);
  }
}

/**
 * Register a new user
 * @param {Object} db - Database connection
 * @param {string} email - User email
 * @param {string} password - Plain text password
 * @returns {Promise<Object>} - User object (without password)
 */
export async function registerUser(db, email, password) {
  try {
    // Hash the password
    const hashedPassword = await hashPassword(password);

    const [insertedRow] = await db
      .insert(users)
      .values({
        email,
        password: hashedPassword,
      })
      .$returningId();

    // Return user data without password
    return {
      id: insertedRow.id,
      email,
    };
  } catch (error) {
    throw new Error(`User registration failed: ${error.message}`);
  }
}

/**
 * Authenticate user credentials
 * @param {Object} db - Database connection
 * @param {string} email - User email
 * @param {string} password - Plain text password
 * @returns {Promise<Object>} - User object (without password) if valid, null otherwise
 */
export async function authenticateUser(db, email, password) {
  try {
    // Find user by email
    const userResults = await db.select().from(users).where(eq(users.email, email));

    if (!userResults || userResults.length === 0) {
      return null;
    }

    const user = userResults[0];

    // Verify password
    const isValid = await verifyPassword(user.password, password);

    if (!isValid) {
      return null;
    }

    // Return user without password
    return {
      id: user.id,
      email: user.email,
    };
  } catch (error) {
    throw new Error(`User authentication failed: ${error.message}`);
  }
}
