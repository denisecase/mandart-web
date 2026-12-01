// ============================================================
// utils/gesture-viewport.js
// ============================================================
//
// WHAT: Mathematical viewport navigation.
// WHY: Support spatial exploration independently of input devices.
//
// REF: mandart-engine-rust/ROTATION.md
// REF: mandart-core/src/get_grid_from_shape_inputs.rs
//
// REQ: Preserve the historical MandArt coordinate convention.
// REQ: Preserve full available numerical precision.
// REQ: Calculate navigation relative to supplied viewport inputs.
// REQ: Preserve unrelated mathematical parameters.
// REQ: Do not mutate supplied inputs.
// REQ: Do not access the DOM or application state.
// REQ: Do not invoke the mathematical engine.
// ============================================================

import { rotateVector } from "./gesture-coordinates.js";

// WHY: Match the historical Swift and Rust grid calculations.
// REQ: Do not substitute Math.PI.
const ENGINE_PI = 3.14159;

/**
 * Validate the mathematical viewport parameters.
 */
function validateViewport(shape) {
  if (
    !Number.isInteger(shape.image_width) ||
    !Number.isInteger(shape.image_height) ||
    shape.image_width < 1 ||
    shape.image_height < 1 ||
    ![
      shape.scale,
      shape.x_center,
      shape.y_center,
      shape.theta,
    ].every(Number.isFinite) ||
    shape.scale <= 0
  ) {
    throw new RangeError("Invalid mathematical viewport.");
  }
}

/**
 * Validate calculated numerical results.
 */
function validateResult(result) {
  if (!Object.values(result).every(Number.isFinite)) {
    throw new RangeError("Viewport exceeds numerical limits.");
  }

  return result;
}

/**
 * Convert an intrinsic raster displacement to a mathematical vector.
 *
 * OBS: Raster Y increases downward.
 * OBS: Mathematical Y increases upward.
 */
export function rasterDeltaToMath(shape, delta) {
  validateViewport(shape);

  return validateResult(
    rotateVector(
      {
        x: delta.x / shape.scale,
        y: -delta.y / shape.scale,
      },
      ENGINE_PI * (-shape.theta) / 180,
    ),
  );
}

/**
 * Convert a continuous raster point to a mathematical offset
 * relative to the engine's center sample.
 */
function rasterPointToOffset(shape, point) {
  validateViewport(shape);

  return rasterDeltaToMath(shape, {
    x: point.x - Math.floor(shape.image_width / 2),

    y:
      point.y -
      (
        shape.image_height -
        1 -
        Math.floor(shape.image_height / 2)
      ),
  });
}

/**
 * Convert an intrinsic raster point to mathematical coordinates.
 */
export function rasterPointToMath(shape, point) {
  const offset = rasterPointToOffset(shape, point);

  return validateResult({
    x: shape.x_center + offset.x,
    y: shape.y_center + offset.y,
  });
}

/**
 * Move the viewport toward a raster displacement.
 *
 * OBS: Positive raster X moves the viewport right.
 * OBS: Positive raster Y moves the viewport down.
 */
export function moveViewport(shape, delta) {
  const offset = rasterDeltaToMath(shape, delta);

  return validateResult({
    x_center: shape.x_center + offset.x,
    y_center: shape.y_center + offset.y,
  });
}

/**
 * Pan by dragging the displayed artwork.
 *
 * WHY: The artwork follows the pointer while the mathematical
 *      viewport moves in the opposite direction.
 */
export function panViewport(shape, delta) {
  return moveViewport(shape, {
    x: -delta.x,
    y: -delta.y,
  });
}

/**
 * Calculate directional navigation proportional to image size.
 *
 * @param {Object} shape - Mathematical viewport.
 * @param {string} direction - left, right, up, or down.
 * @param {number} fraction - Fraction of visible image extent.
 * @returns {Object} Updated mathematical center.
 */
export function nudgeViewport(shape, direction, fraction = 0.1) {
  validateViewport(shape);

  if (
    !Number.isFinite(fraction) ||
    fraction <= 0
  ) {
    throw new RangeError("Invalid movement fraction.");
  }

  const horizontal = shape.image_width * fraction;
  const vertical = shape.image_height * fraction;

  switch (direction) {
    case "left":
      return moveViewport(shape, { x: -horizontal, y: 0 });

    case "right":
      return moveViewport(shape, { x: horizontal, y: 0 });

    case "up":
      return moveViewport(shape, { x: 0, y: -vertical });

    case "down":
      return moveViewport(shape, { x: 0, y: vertical });

    default:
      throw new RangeError("Invalid movement direction.");
  }
}

/**
 * Calculate an anchored viewport transformation.
 *
 * REQ: Preserve the mathematical point associated with the
 *      starting anchor at the destination anchor.
 *
 * OBS: Identical anchors produce anchored zoom.
 * OBS: Different anchors support combined pan and zoom.
 * OBS: Anchors use intrinsic raster coordinates.
 *
 * @param {Object} shape - Initial mathematical viewport.
 * @param {number} factor - Magnification multiplier.
 * @param {Object} startAnchor - Initial raster anchor.
 * @param {Object} endAnchor - Destination raster anchor.
 * @returns {Object} Updated center and magnification.
 */
export function transformViewport(
  shape,
  factor,
  startAnchor,
  endAnchor = startAnchor,
) {
  validateViewport(shape);

  if (!Number.isFinite(factor) || factor <= 0) {
    throw new RangeError("Invalid zoom factor.");
  }

  const scale = shape.scale * factor;

  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError("Magnification exceeds numerical limits.");
  }

  const before = rasterPointToOffset(shape, startAnchor);

  const after = rasterPointToOffset(
    { ...shape, scale },
    endAnchor,
  );

  // WHY: Subtract offsets before adding the center.
  //      Avoid unnecessary cancellation at deep magnification.
  return validateResult({
    x_center: shape.x_center + (before.x - after.x),
    y_center: shape.y_center + (before.y - after.y),
    scale,
  });
}