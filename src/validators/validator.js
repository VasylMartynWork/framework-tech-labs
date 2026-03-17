/**
 * Validator module using AJV
 */

const Ajv = require('ajv');
const {
  bookSchema,
  booksPatchSchema,
  querySchema,
  bookIdParamSchema,
  configSchema,
} = require('./schemas');

const ajv = new Ajv();

// Compile validators
const validateBook = ajv.compile(bookSchema);
const validateBookPatch = ajv.compile(booksPatchSchema);
const validateQuery = ajv.compile(querySchema);
const validateBookIdParam = ajv.compile(bookIdParamSchema);
const validateConfig = ajv.compile(configSchema);

/**
 * Validate POST book request body
 * @param {*} data - Data to validate
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validateBookData(data) {
  const valid = validateBook(data);
  if (!valid) {
    const errors = validateBook.errors.map((err) => `${err.instancePath || 'root'} ${err.message}`);
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

/**
 * Validate PATCH book request body
 * @param {*} data - Data to validate
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validateBookPatchData(data) {
  const valid = validateBookPatch(data);
  if (!valid) {
    const errors = validateBookPatch.errors.map(
      (err) => `${err.instancePath || 'root'} ${err.message}`,
    );
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

/**
 * Validate query parameters
 * @param {*} data - Query data to validate
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validateQueryParams(data) {
  const valid = validateQuery(data);
  if (!valid) {
    const errors = validateQuery.errors.map(
      (err) => `${err.instancePath || 'root'} ${err.message}`,
    );
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

/**
 * Validate book ID parameter
 * @param {*} data - ID parameter data to validate
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validateBookIdParams(data) {
  const valid = validateBookIdParam(data);
  if (!valid) {
    const errors = validateBookIdParam.errors.map(
      (err) => `${err.instancePath || 'root'} ${err.message}`,
    );
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

/**
 * Validate configuration
 * @param {*} data - Config data to validate
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
function validateConfigData(data) {
  const valid = validateConfig(data);
  if (!valid) {
    const errors = validateConfig.errors.map(
      (err) => `${err.instancePath || 'root'} ${err.message}`,
    );
    return { valid: false, errors };
  }
  return { valid: true, errors: [] };
}

module.exports = {
  validateBookData,
  validateBookPatchData,
  validateQueryParams,
  validateBookIdParams,
  validateConfigData,
};
