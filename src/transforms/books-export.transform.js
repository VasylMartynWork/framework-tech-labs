import { Transform } from 'stream';

/**
 * Normalizes outgoing books for CSV export and optionally builds absolute image URL
 */
export class BooksExportTransform extends Transform {
  constructor({ request }) {
    super({ objectMode: true });
    this.request = request;
  }

  _transform(book, _encoding, callback) {
    const protocol = 'http';
    const host = this.request.hostname || this.request.host || 'localhost';
    const port = this.request.getEnvs().PORT || 3000;

    callback(null, {
      ...book,
      image: book.image ? `${protocol}://${host}:${port}/uploads${book.image}` : null,
    });
  }
}
