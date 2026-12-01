// ============================================================
// services/actions-viewport.js
// ============================================================
//
// WHAT: Mathematical viewport navigation actions.
// WHY: Provide consistent navigation independently of
//      pointer, keyboard, button, or touch interaction.
//
// REQ: Preserve artistic inputs and file identity.
// REQ: Commit related viewport parameters atomically.
// REQ: Reject invalid navigation without modifying state.
// REQ: Preserve full available numerical precision.
// REQ: Reuse centralized shape-state validation.
// REQ: Do not access the DOM.
// REQ: Do not directly request canvas rendering.
// ============================================================

import {
  getShapeState,
  updateShapeState,
} from "../state/state-shape-inputs.js";

import {
  nudgeViewport,
  panViewport,
  transformViewport,
} from "../utils/gesture-viewport.js";

/**
 * Calculate and commit a viewport operation.
 *
 * @param {Function} operation - Viewport transformation.
 * @returns {boolean} Success status.
 */
function applyViewportOperation(operation) {
  let updates;

  try {
    updates = operation(getShapeState());
  } catch (error) {
    if (error instanceof RangeError) {
      return false;
    }

    throw error;
  }

  return updateShapeState(updates);
}

/**
 * Move the viewport in a specified screen direction.
 *
 * @param {string} direction - left, right, up, or down.
 * @param {number} fraction - Fraction of visible extent.
 * @returns {boolean} Success status.
 */
export function navigateViewport(direction, fraction = 0.1) {
  return applyViewportOperation(
    (shape) => nudgeViewport(shape, direction, fraction),
  );
}

/**
 * Pan the viewport by an intrinsic raster displacement.
 *
 * @param {Object} delta - Raster displacement { x, y }.
 * @returns {boolean} Success status.
 */
export function dragViewport(delta) {
  return applyViewportOperation(
    (shape) => panViewport(shape, delta),
  );
}

/**
 * Zoom around an intrinsic raster anchor.
 *
 * OBS: Without an explicit anchor, preserve the mathematical
 *      center using the engine's center sample.
 *
 * @param {number} factor - Magnification multiplier.
 * @param {Object} anchor - Optional intrinsic raster point.
 * @returns {boolean} Success status.
 */
export function zoomViewport(factor, anchor = null) {
  return applyViewportOperation((shape) => {
    const point = anchor ?? {
      x: Math.floor(shape.image_width / 2),

      y:
        shape.image_height -
        1 -
        Math.floor(shape.image_height / 2),
    };

    return transformViewport(shape, factor, point);
  });
}

/**
 * Apply combined pan and zoom.
 *
 * @param {number} factor - Magnification multiplier.
 * @param {Object} startAnchor - Initial raster anchor.
 * @param {Object} endAnchor - Destination raster anchor.
 * @returns {boolean} Success status.
 */
export function panAndZoomViewport(
  factor,
  startAnchor,
  endAnchor,
) {
  return applyViewportOperation(
    (shape) => transformViewport(
      shape,
      factor,
      startAnchor,
      endAnchor,
    ),
  );
}