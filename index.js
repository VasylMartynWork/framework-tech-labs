const { createServer } = require("node:http");
const config = require("./config");

let BOOKS = [
  { id: 1, title: "Kobzar", author: "Shevchenko", year: 1840 },
  { id: 2, title: "Lisova pisnia", author: "Lesia Ukrainka", year: 1911 },
  { id: 3, title: "Tini zabutykh predkiv", author: "Kotsiubynsky", year: 1911 },
];

// Функція форматування дати для логів: DD.MM.YYYY HH:mm:ss
function formatDate(date) {
  const pad = (num) => String(num).padStart(2, '0');
  
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  
  return `${day}.${month}.${year} ${hours}:${minutes}:${seconds}`;
}

// Функція логування
function log(level, message) {
  const timestamp = formatDate(new Date());
  console.log(`[${timestamp}] [${level}] ${message}`);
}

// Функція логування запитів
function logRequest(method, url, statusCode) {
  const timestamp = formatDate(new Date());
  const level = statusCode >= 400 ? 'ERROR' : 'INFO';
  
  // У development режимі логуємо всі запити
  // У production режимі логуємо тільки помилки (4xx, 5xx)
  if (config.IS_DEVELOPMENT || statusCode >= 400) {
    console.log(`[${timestamp}] [${level}] - - > ${method} ${url} | Status: ${statusCode}`);
  }
}

// Функція для пошуку максимального ID
function getNextId() {
  if (BOOKS.length === 0) return 1;
  return Math.max(...BOOKS.map((b) => b.id)) + 1;
}

// Створюємо HTTP сервер з обробкою REST API
const server = createServer((req, res) => {
  const method = req.method;
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  res.setHeader("Content-Type", "application/json; charset=utf-8");

  // --- GET: Health Check endpoint ---
  if (method === "GET" && pathname === "/health") {
    const healthData = {
      pid: process.pid,
      nodeVersion: process.version,
      platform: process.platform,
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
    };
    
    res.statusCode = 200;
    res.end(JSON.stringify(healthData, null, 2));
    logRequest(method, pathname, 200);
    return;
  }

  // --- GET: Отримання списку книг з фільтром по автору ---
  if (method === "GET" && pathname === "/books") {
    const authorQuery = parsedUrl.searchParams.get("author");

    let filteredBooks = BOOKS;
    if (authorQuery) {
      filteredBooks = BOOKS.filter((book) =>
        book.author.toLowerCase().includes(authorQuery.toLowerCase()),
      );
    }

    res.statusCode = 200;
    const result = JSON.stringify({
      total: filteredBooks.length,
      books: filteredBooks,
    });
    res.end(result);
    logRequest(method, pathname, 200);
    return;
  }

  // --- POST: Додавання нової книги до каталогу ---
  if (method === "POST" && pathname === "/books") {
    let bodyData = "";
    
    req.on("data", (chunk) => {
      bodyData += chunk.toString();
    });
    
    req.on("end", () => {
      try {
        const bookData = JSON.parse(bodyData);
        
        // Валідація обов'язкових полів
        if (!bookData.title || !bookData.author) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({
              error: "Title and Author are required fields",
            }),
          );
          logRequest(method, pathname, 400);
          return;
        }

        // Створення нової книги
        const newBook = {
          id: getNextId(),
          title: bookData.title,
          author: bookData.author,
          year: bookData.year || new Date().getFullYear(),
        };
        
        BOOKS.push(newBook);
        
        res.statusCode = 201;
        res.end(
          JSON.stringify({
            message: "Book added successfully",
            book: newBook,
          }),
        );
        logRequest(method, pathname, 201);
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Invalid JSON format" }));
        logRequest(method, pathname, 400);
      }
    });
    return;
  }

  // --- PATCH: Оновлення інформації про книгу ---
  if (method === "PATCH" && pathname.startsWith("/books/")) {
    const bookId = parseInt(pathname.split("/")[2], 10);
    
    let bodyData = "";
    req.on("data", (chunk) => {
      bodyData += chunk.toString();
    });
    
    req.on("end", () => {
      try {
        const bookIndex = BOOKS.findIndex((book) => book.id === bookId);
        
        if (bookIndex === -1) {
          res.statusCode = 404;
          res.end(
            JSON.stringify({ error: "Book not found in catalog" }),
          );
          logRequest(method, pathname, 404);
          return;
        }

        const updates = JSON.parse(bodyData);
        
        // Забороняємо зміну ID
        if (updates.id !== undefined) {
          delete updates.id;
        }
        
        // Оновлюємо книгу
        BOOKS[bookIndex] = { ...BOOKS[bookIndex], ...updates };
        
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            message: "Book updated successfully",
            book: BOOKS[bookIndex],
          }),
        );
        logRequest(method, pathname, 200);
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Invalid JSON format" }));
        logRequest(method, pathname, 400);
      }
    });
    return;
  }

  // --- DELETE: Видалення книги з каталогу ---
  if (method === "DELETE" && pathname.startsWith("/books/")) {
    const bookId = parseInt(pathname.split("/")[2], 10);
    const initialCount = BOOKS.length;
    
    BOOKS = BOOKS.filter((book) => book.id !== bookId);

    if (BOOKS.length < initialCount) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          message: "Book removed from catalog",
        }),
      );
      logRequest(method, pathname, 200);
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "Book not found" }));
      logRequest(method, pathname, 404);
    }
    return;
  }

  // 404: Маршрут не знайдено
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Endpoint not found" }));
  logRequest(method, pathname, 404);
});

// Функція graceful shutdown
function gracefulShutdown(signal) {
  log('INFO', `Received ${signal} signal. Starting graceful shutdown...`);
  
  // Таймаут для примусового завершення (10 секунд)
  const forceShutdownTimeout = setTimeout(() => {
    log('ERROR', 'Force shutdown: server did not close in time');
    process.exit(1);
  }, 10000);
  
  // Закриваємо HTTP сервер
  server.close((err) => {
    clearTimeout(forceShutdownTimeout);
    
    if (err) {
      log('ERROR', `Error during server shutdown: ${err.message}`);
      process.exit(1);
    } else {
      log('INFO', 'Server closed successfully. Exiting process.');
      process.exit(0);
    }
  });
}

// Обробка сигналів SIGINT та SIGTERM
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Глобальні обробники помилок
process.on('uncaughtException', (error) => {
  log('ERROR', `Uncaught Exception: ${error.message}`);
  log('ERROR', error.stack);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  log('ERROR', `Unhandled Rejection at: ${promise}, reason: ${reason}`);
  gracefulShutdown('unhandledRejection');
});

// Запуск сервера
server.listen(config.PORT, config.HOSTNAME, () => {
  log('INFO', `Book Catalog API running at http://${config.HOSTNAME}:${config.PORT}/`);
  log('INFO', `Environment: ${config.NODE_ENV}`);
  log('INFO', 'Available endpoints: GET/POST /books, PATCH/DELETE /books/:id, GET /health');
});
