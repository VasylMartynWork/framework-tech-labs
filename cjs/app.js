 
const fastify  = require('fastify');
const { routes } = require('./routes/api.routes');

function buildApp() {
  const app = fastify({ logger: true });

  const config = require('./config/env');
  config.port = 9999; 

  const errorHandler = require('./plugins/error-handler');
  app.register(errorHandler);

  app.get('/health', async () => ({ status: 'ok' }));

  app.register(routes, { prefix: '/api' });

  return app;
}

module.exports = buildApp;
