import { Transform } from 'stream';

/**
 * Converts object stream into NDJSON lines
 */
export class NdjsonTransform extends Transform {
  constructor() {
    super({ writableObjectMode: true });
  }

  _transform(chunk, _encoding, callback) {
    callback(null, `${JSON.stringify(chunk)}\n`);
  }
}
