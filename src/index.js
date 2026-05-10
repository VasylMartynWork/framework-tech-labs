import { fileURLToPath } from 'url';
import { startServer } from './app.js';

const isExecutedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isExecutedDirectly) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
