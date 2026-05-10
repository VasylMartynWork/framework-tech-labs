import { describe, expect, it } from 'vitest';
import { convertToCsv, parseFromCsv, validateImportRecord } from '../../../src/utils/csv.js';

describe('utils/csv', () => {
  it('converts records to CSV and parses back preserving values', () => {
    const rows = [
      { title: 'Dune', author: 'Herbert', year: 1965 },
      { title: 'Foundation', author: 'Asimov', year: 1951 },
    ];

    const csv = convertToCsv(rows, ['title', 'author', 'year']);
    const parsed = parseFromCsv(csv, ['title', 'author', 'year']);

    expect(csv).toContain('title,author,year');
    expect(parsed).toEqual([
      { title: 'Dune', author: 'Herbert', year: '1965' },
      { title: 'Foundation', author: 'Asimov', year: '1951' },
    ]);
  });

  it('returns validation errors for missing required fields and invalid year', () => {
    const result = validateImportRecord({ title: '', author: '', year: 'abc' }, ['title', 'author']);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      'Missing required field: title',
      'Missing required field: author',
      'Invalid year: abc (must be between 1000 and 2100)',
    ]);
  });

  it('accepts valid record', () => {
    const result = validateImportRecord({ title: 'Clean Code', author: 'Martin', year: '2008' }, []);

    expect(result).toEqual({ valid: true, errors: [] });
  });
});
