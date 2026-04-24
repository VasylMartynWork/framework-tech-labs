import { Transform } from 'stream';

/**
 * Adds age field for each book record based on publication year
 */
export class BookAgeTransform extends Transform {
  constructor() {
    super({ objectMode: true });
  }

  _transform(book, _encoding, callback) {
    const year = Number(book.year);
    const currentYear = new Date().getFullYear();
    const age = Number.isFinite(year) ? Math.max(0, currentYear - year) : null;

    callback(null, {
      ...book,
      age,
    });
  }
}
