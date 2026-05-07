import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

function loadEnvFile(envPath) {
  try {
    const content = readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmedLine = line.trim();
      if (!trimmedLine || trimmedLine.startsWith('#')) continue;

      const equalsIndex = trimmedLine.indexOf('=');
      if (equalsIndex === -1) continue;

      const key = trimmedLine.slice(0, equalsIndex).trim();
      const value = trimmedLine.slice(equalsIndex + 1).trim();

      if (process.env[key] === undefined) {
        process.env[key] = value.replace(/^['\"]|['\"]$/g, '');
      }
    }
  } catch {
    // Ignore missing .env file and fall back to the current environment.
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile(path.resolve(__dirname, '.env'));

export default {
  schema: './src/db/schema.js',
  out: './drizzle',
  dialect: 'mysql',
  dbCredentials: {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DB,
  },
};