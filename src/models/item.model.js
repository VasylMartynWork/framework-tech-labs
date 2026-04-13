/**
 * Book Item Model
 * Defines the complete structure of a book object with default values
 * Used as a template for creating new records and migrating existing files
 */

export const ItemModel = {
  id: null,
  title: '',
  author: '',
  year: new Date().getFullYear(),
  genreId: null,
  image: null,
};

/**
 * Get a new instance of the model with default values
 * Useful for ensuring consistent structure
 * @returns {Object} - New item with all default values
 */
export function createNewItem(overrides = {}) {
  return {
    ...ItemModel,
    ...overrides,
  };
}
