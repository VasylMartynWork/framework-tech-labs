// Валідація змінних середовища
function validateConfig() {
  const errors = [];

  // Перевірка PORT
  const port = process.env.PORT;
  if (!port) {
    errors.push('PORT is required');
  } else {
    const portNum = parseInt(port, 10);
    if (isNaN(portNum) || portNum <= 0 || portNum > 65535) {
      errors.push('PORT must be a valid number between 1 and 65535');
    }
  }

  // Перевірка HOSTNAME
  if (!process.env.HOSTNAME) {
    errors.push('HOSTNAME is required');
  }

  // Перевірка NODE_ENV
  const nodeEnv = process.env.NODE_ENV;
  if (!nodeEnv) {
    errors.push('NODE_ENV is required');
  } else if (nodeEnv !== 'development' && nodeEnv !== 'production') {
    errors.push('NODE_ENV must be either "development" or "production"');
  }

  // Якщо є помилки - вивести і завершити процес
  if (errors.length > 0) {
    console.error('Configuration validation failed:');
    errors.forEach((error) => console.error(`  - ${error}`));
    console.error('\nPlease check your .env file or environment variables.');
    process.exit(1);
  }
}

// Виконуємо валідацію
validateConfig();

// Експортуємо конфігурацію
const config = {
  PORT: parseInt(process.env.PORT, 10),
  HOSTNAME: process.env.HOSTNAME,
  NODE_ENV: process.env.NODE_ENV,
  IS_DEVELOPMENT: process.env.NODE_ENV === 'development',
  IS_PRODUCTION: process.env.NODE_ENV === 'production',
};

module.exports = config;
