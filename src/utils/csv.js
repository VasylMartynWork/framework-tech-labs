/**
 * CSV Utility Functions
 * Handles CSV export and import operations
 */

import { stringify } from 'csv-stringify/sync';
import { parse } from 'csv-parse/sync';

/**
 * Convert array of objects to CSV string
 * @param {Array<Object>} data - Array of objects to convert
 * @param {Array<string>} _columns - Column headers (keys from objects)
 * @returns {string} - CSV formatted string
 */
export function convertToCsv(data, _columns) {
  return stringify(data, {
    header: true,
    columns: _columns,
  });
}

/**
 * Parse CSV string to array of objects
 * @param {string} csvContent - CSV content as string
 * @param {Array<string>} _columns - Expected column headers
 * @returns {Array<Object>} - Array of parsed objects
 */
export function parseFromCsv(csvContent, _columns) {
  return parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
}

/**
 * Validate imported record against expected structure
 * @param {Object} record - Record to validate
 * @param {Array<string>} _expectedColumns - Expected column names
 * @returns {Object} - { valid: boolean, errors: Array<string> }
 */
export function validateImportRecord(record, _expectedColumns) {
  const errors = [];

  if (!record) {
    errors.push('Record is empty');
    return { valid: false, errors };
  }

  // Check for required fields
  if (!record.title) {
    errors.push('Missing required field: title');
  }
  if (!record.author) {
    errors.push('Missing required field: author');
  }

  // Validate year if present
  if (record.year) {
    const year = parseInt(record.year, 10);
    if (Number.isNaN(year) || year < 1000 || year > 2100) {
      errors.push(`Invalid year: ${record.year} (must be between 1000 and 2100)`);
    }
  }

  return { valid: errors.length === 0, errors };
}
