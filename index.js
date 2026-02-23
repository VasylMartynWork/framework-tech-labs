const { createServer } = require("node:http");

let BOOKS = [
  { id: 1, title: "Kobzar", author: "Shevchenko", year: 1840 },
  { id: 2, title: "Lisova pisnia", author: "Lesia Ukrainka", year: 1911 },
  { id: 3, title: "Tini zabutykh predkiv", author: "Kotsiubynsky", year: 1911 },
];

const PORT = process.env.PORT || 3000;
const HOSTNAME = process.env.HOSTNAME || "localhost";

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
    return res.end(
      JSON.stringify({
        total: filteredBooks.length,
        books: filteredBooks,
      }),
    );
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
          return res.end(
            JSON.stringify({
              error: "Title and Author are required fields",
            }),
          );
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
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Invalid JSON format" }));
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
          return res.end(
            JSON.stringify({ error: "Book not found in catalog" }),
          );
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
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: "Invalid JSON format" }));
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
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: "Book not found" }));
    }
    return;
  }

  // 404: Маршрут не знайдено
  res.statusCode = 404;
  res.end(JSON.stringify({ error: "Endpoint not found" }));
});

// Запуск сервера
server.listen(PORT, HOSTNAME, () => {
  console.log(`Book Catalog API running at http://${HOSTNAME}:${PORT}/`);
  console.log(`Available endpoints: GET/POST /books, PATCH/DELETE /books/:id`);
});
