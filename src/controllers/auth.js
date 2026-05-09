/**
 * Authentication Controllers
 *
 * Handles HTTP requests for:
 * - User registration
 * - User login
 * - User logout
 */

import * as authService from '#services/auth';

import { eq } from 'drizzle-orm';
import { users } from '../db/schema.js';

/**
 * POST /auth/register
 * Register a new user
 *
 * @param {FastifyRequest} request - Request object containing email and password
 * @param {FastifyReply} reply - Reply object
 * @returns {Object} - User object (without password) with 201 status
 * @throws {Error} - If email already exists or validation fails
 */
export async function register(request, reply) {
  const { email, password } = request.body;

  try {
    // Check if user with this email already exists
    const existingUser = await request.server.db.select().from(users).where(eq(users.email, email));

    if (existingUser && existingUser.length > 0) {
      return reply.status(400).send({
        message: 'User with this email already exists',
      });
    }

    // Register new user
    const user = await authService.registerUser(request.server.db, email, password);

    // Return 201 Created
    return reply.status(201).send(user);
  } catch (error) {
    request.log.error(error, 'Registration error');
    return reply.status(500).send({
      message: 'Registration failed',
    });
  }
}

/**
 * POST /auth/login
 * Authenticate user and create session
 *
 * @param {FastifyRequest} request - Request object containing email and password
 * @param {FastifyReply} reply - Reply object
 * @returns {Object} - User object (without password) with 200 status
 * @throws {Error} - If credentials are invalid
 */
export async function login(request, reply) {
  const { email, password } = request.body;

  try {
    // Authenticate user
    const user = await authService.authenticateUser(request.server.db, email, password);

    if (!user) {
      return reply.status(400).send({
        message: 'Invalid email or password',
      });
    }

    // Create session
    request.session.userId = user.id;
    request.session.email = user.email;

    // Return 200 OK
    return reply.status(200).send(user);
  } catch (error) {
    request.log.error(error, 'Login error');
    return reply.status(500).send({
      message: 'Login failed',
    });
  }
}

/**
 * POST /auth/logout
 * Destroy user session
 *
 * @param {FastifyRequest} request - Request object
 * @param {FastifyReply} reply - Reply object
 * @returns {void} - Returns 204 No Content
 */
export async function logout(request, reply) {
  try {
    await new Promise((resolve, reject) => {
      request.session.destroy((err) => {
        if (err) {
          return reject(err);
        }

        return resolve();
      });
    });

    return reply.status(204).send();
  } catch (error) {
    request.log.error(error, 'Logout error');
    return reply.status(500).send({
      message: 'Logout failed',
    });
  }
}
