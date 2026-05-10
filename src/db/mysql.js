/**
 * MySQL pool plugin for Fastify
 * Provides a pooled connection via fastify.mysql
 */

import fp from 'fastify-plugin';
import mysql from 'mysql2/promise';

async function mysqlPlugin(fastify) {
  const { MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DB, NODE_ENV } = fastify.config;

  let pool;
  try {
    pool = mysql.createPool({
      host: MYSQL_HOST,
      port: Number(MYSQL_PORT),
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DB,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    await pool.query('SELECT 1');
  } catch (error) {
    fastify.log.error(error, 'MySQL connection failed');
    // In test mode, throw error instead of exiting process
    // This allows tests to fail properly instead of terminating the runner
    if (NODE_ENV === 'test') {
      throw error;
    }
    process.exit(1);
  }

  fastify.decorate('mysql', pool);

  fastify.addHook('onClose', async () => {
    try {
      await pool.end();
      fastify.log.info('MySQL pool closed');
    } catch (error) {
      fastify.log.error(error, 'Failed to close MySQL pool');
    }
  });
}

export default fp(mysqlPlugin, { name: 'mysql' });
