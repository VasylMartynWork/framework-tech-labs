import { int, mysqlTable, varchar } from 'drizzle-orm/mysql-core';

export const books = mysqlTable('books', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  author: varchar('author', { length: 255 }).notNull(),
  year: int('year').notNull(),
  genreId: int('genre_id'),
  image: varchar('image', { length: 255 }),
});

export const users = mysqlTable('users', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
});

export const schema = {
  books,
  users,
};
