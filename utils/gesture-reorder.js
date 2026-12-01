// ============================================================
// utils/gesture-reorder.js
// ============================================================
//
// WHAT: General-purpose ordered collection movement.
// WHY: Separate collection operations from gesture handling.
//
// REQ: Preserve collection length and object identity.
// REQ: Preserve relative order of unaffected entries.
// REQ: Never mutate the supplied collection.
// REQ: Do not access the DOM.
// REQ: Do not access application state.
// ============================================================

/**
 * Move an entry to a specified final index.
 *
 * @param {Array} items - Ordered collection.
 * @param {number} fromIndex - Original index.
 * @param {number} toIndex - Final index.
 * @returns {Array} Reordered shallow copy.
 */
export function reorderItems(items, fromIndex, toIndex) {
  if (!Array.isArray(items)) {
    throw new TypeError("Expected an array.");
  }

  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    throw new RangeError("Invalid collection index.");
  }

  const reordered = [...items];

  const [item] = reordered.splice(fromIndex, 1);

  reordered.splice(toIndex, 0, item);

  return reordered;
}