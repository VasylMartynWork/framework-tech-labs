/**
 * Application configuration with AJV validation
 */

import { validateConfigData } from '#validators/validator';

// Check if all required environment variables are set and parse them
const envVars = {
  PORT: parseInt(process.env.PORT, 10),
  HOSTNAME: process.env.HOSTNAME,
  NODE_ENV: process.env.NODE_ENV,
};

// Validate configuration using AJV
const { valid, errors } = validateConfigData(envVars);

if (!valid) {
  console.error('Configuration validation failed:');
  errors.forEach((error) => console.error(`  - ${error}`));
  console.error('\nPlease check your .env file or environment variables.');
  process.exit(1);
}

export const config = {
  PORT: envVars.PORT,
  HOSTNAME: envVars.HOSTNAME,
  NODE_ENV: envVars.NODE_ENV,
  IS_DEVELOPMENT: envVars.NODE_ENV === 'development',
  IS_PRODUCTION: envVars.NODE_ENV === 'production',
};

export default config;
