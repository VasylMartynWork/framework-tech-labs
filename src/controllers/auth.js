/**
 * Authentication controllers
 *
 * Handles:
 * - User registration (POST /auth/register)
 * - User login (POST /auth/login)
 * - Token refresh (POST /auth/refresh)
 * - User logout (POST /auth/logout)
 */

import * as authService from '#services/auth';
import { users } from '../db/schema.js';

function getTokenTtlSeconds(value, fallback) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : fallback;
}

/**
 * Register a new user
 * POST /auth/register
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function register(request, reply) {
  const { email, password } = request.body;

  try {
    const existingUser = await authService.findUserByEmail(request.server.db, email, { users });

    if (existingUser) {
      return reply.status(409).send({
        statusCode: 409,
        error: 'Email already registered',
      });
    }

    const user = await authService.createUser(request.server.db, { email, password }, { users });

    reply.status(201).send({
      message: 'User registered successfully',
      user,
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return reply.status(409).send({
        statusCode: 409,
        error: error.message,
      });
    }
    throw error;
  }
}

/**
 * Login user
 * POST /auth/login
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function login(request, reply) {
  const { email, password } = request.body;
  const accessTokenTtl = getTokenTtlSeconds(request.server.config.JWT_ACCESS_TOKEN_TTL, 900);
  const refreshTokenTtl = getTokenTtlSeconds(request.server.config.JWT_REFRESH_TOKEN_TTL, 604800);

  try {
    const user = await authService.authenticateUser(request.server.db, email, password, { users });

    // Generate access token
    const accessToken = request.server.jwt.sign(
      { id: user.id, email: user.email },
      {
        expiresIn: accessTokenTtl,
      },
    );

    // Generate refresh token
    const refreshToken = request.server.jwt.sign(
      { id: user.id, type: 'refresh' },
      {
        expiresIn: refreshTokenTtl,
      },
    );

    // Store refresh token in Redis
    await request.server.redis.set(`refresh_token:${user.id}`, refreshToken, 'EX', refreshTokenTtl);

    // Set refresh token as httpOnly cookie
    reply.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: request.server.config.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: refreshTokenTtl * 1000,
      path: '/auth',
    });

    reply.status(200).send({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
      },
    });
  } catch (error) {
    if (error.statusCode === 401) {
      return reply.status(401).send({
        statusCode: 401,
        error: error.message,
      });
    }
    throw error;
  }
}

/**
 * Refresh access token
 * POST /auth/refresh
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function refresh(request, reply) {
  const refreshToken = request.cookies.refreshToken;
  const accessTokenTtl = getTokenTtlSeconds(request.server.config.JWT_ACCESS_TOKEN_TTL, 900);

  if (!refreshToken) {
    return reply.status(401).send({
      statusCode: 401,
      error: 'Refresh token not found',
    });
  }

  try {
    // Verify refresh token signature
    const decoded = request.server.jwt.verify(refreshToken);

    // Check if token is stored in Redis (not revoked)
    const storedToken = await request.server.redis.get(`refresh_token:${decoded.id}`);
    if (!storedToken || storedToken !== refreshToken) {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Invalid refresh token',
      });
    }

    // Generate new access token
    const newAccessToken = request.server.jwt.sign(
      { id: decoded.id, email: decoded.email },
      {
        expiresIn: accessTokenTtl,
      },
    );

    reply.status(200).send({
      accessToken: newAccessToken,
    });
  } catch {
    return reply.status(401).send({
      statusCode: 401,
      error: 'Invalid refresh token',
    });
  }
}

/**
 * Logout user
 * POST /auth/logout
 * @param {FastifyRequest} request
 * @param {FastifyReply} reply
 * @returns {Promise<void>}
 */
export async function logout(request, reply) {
  try {
    // Get user ID from JWT
    const decoded = request.user;

    if (decoded && decoded.id) {
      // Delete refresh token from Redis
      await request.server.redis.del(`refresh_token:${decoded.id}`);
    }

    // Add access token to blacklist in Redis with TTL until expiration
    const accessToken = request.headers.authorization?.replace('Bearer ', '');
    if (accessToken) {
      try {
        const decodedToken = request.server.jwt.verify(accessToken);
        const ttl = decodedToken.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await request.server.redis.set(`blacklist:${accessToken}`, '1', 'EX', ttl);
        }
      } catch {
        // Token already expired or invalid, ignore
      }
    }

    // Clear refresh token cookie
    reply.clearCookie('refreshToken', { path: '/auth' });

    reply.status(204).send();
  } catch {
    // Log error but still return 204 for logout
    request.server.log.warn('Error during logout');
    reply.status(204).send();
  }
}
