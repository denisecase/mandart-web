// ============================================================
// utils/gesture-coordinates.js
// ============================================================
//
// WHAT: General-purpose spatial coordinate transformations.
// WHY: Separate coordinate calculations from gesture handling.
//
// REQ: Preserve full available numerical precision.
// REQ: Distinguish displayed and intrinsic coordinates.
// REQ: Support independently scaled horizontal and vertical axes.
// REQ: Do not access the DOM.
// REQ: Do not access application state.
// ============================================================

/**
 * Convert a displayed displacement to intrinsic coordinates.
 *
 * @param {Object} delta - Displayed displacement { x, y }.
 * @param {Object} display - Displayed dimensions { width, height }.
 * @param {Object} intrinsic - Intrinsic dimensions { width, height }.
 * @returns {Object} Intrinsic displacement.
 */
export function scaleDisplacement(delta, display, intrinsic) {
  if (
    ![
      delta.x,
      delta.y,
      display.width,
      display.height,
      intrinsic.width,
      intrinsic.height,
    ].every(Number.isFinite) ||
    display.width <= 0 ||
    display.height <= 0 ||
    intrinsic.width <= 0 ||
    intrinsic.height <= 0
  ) {
    throw new RangeError("Invalid coordinate transformation.");
  }

  return {
    x: delta.x * (intrinsic.width / display.width),
    y: delta.y * (intrinsic.height / display.height),
  };
}

/**
 * Convert a browser client point to continuous raster coordinates.
 *
 * OBS: Integer raster coordinates represent pixel centers.
 * OBS: The displayed image edges correspond to -0.5 and
 *      dimension - 0.5 in raster coordinates.
 *
 * @param {Object} point - Browser client point { x, y }.
 * @param {Object} bounds - Actual displayed image bounds.
 * @param {Object} intrinsic - Intrinsic image dimensions.
 * @returns {Object} Continuous raster coordinates.
 */
export function clientPointToRaster(point, bounds, intrinsic) {
  const delta = scaleDisplacement(
    {
      x: point.x - bounds.left,
      y: point.y - bounds.top,
    },
    bounds,
    intrinsic,
  );

  return {
    x: delta.x - 0.5,
    y: delta.y - 0.5,
  };
}

/**
 * Rotate a vector in a Cartesian coordinate system.
 *
 * @param {Object} vector - Cartesian vector { x, y }.
 * @param {number} radians - Rotation in radians.
 * @returns {Object} Rotated vector.
 */
export function rotateVector(vector, radians) {
  if (![vector.x, vector.y, radians].every(Number.isFinite)) {
    throw new RangeError("Invalid rotation.");
  }

  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    x: vector.x * cos - vector.y * sin,
    y: vector.x * sin + vector.y * cos,
  };
}