// state/state-shape-inputs.js
// Manages Shape Inputs state
// Contract:
// - Valid partial updates preserve all other shape parameters.
// - Invalid updates leave the entire state unchanged.
// - Unchanged shape parameters do not trigger notifications.
// - Subscribers receive independent snapshots.
// - Mathematical precision is preserved without rounding or tolerance-based comparisons.

import { eventBus } from "../utils/event-bus.js";
import ShapeInputs from "../models/ShapeInputs.js";

// Initialize internal state using the model defaults.
let shapeState = new ShapeInputs();

// REQ: Match the numerical representation used by the Rust WASM API.
// REF: mandart-engine-rust/mandart-wasm/src/api_types.rs
const U32_MAX = 4_294_967_295;
const I32_MIN = -2_147_483_648;
const I32_MAX = 2_147_483_647;

/**
 * Validate shape parameters before they reach the mathematical engine.
 * @param {ShapeInputs} shape - Candidate shape state.
 * @returns {boolean} Whether the shape parameters are valid.
 */
function isValidShape(shape) {
  // REQ: All shape parameters must be finite numbers.
  if (!Object.values(shape).every(Number.isFinite)) {
    return false;
  }

  // REQ: Image dimensions must be positive Rust u32 values.
  if (
    !Number.isInteger(shape.image_width) ||
    shape.image_width < 1 ||
    shape.image_width > U32_MAX ||
    !Number.isInteger(shape.image_height) ||
    shape.image_height < 1 ||
    shape.image_height > U32_MAX
  ) {
    return false;
  }

  // REQ: Mandelbrot power must be representable as a Rust i32.
  if (
    !Number.isInteger(shape.mand_power_real) ||
    shape.mand_power_real < I32_MIN ||
    shape.mand_power_real > I32_MAX
  ) {
    return false;
  }

  // REQ: Preserve mathematically meaningful calculation inputs.
  // REF: mandart-core/src/get_grid_from_shape_inputs.rs
  return (
    shape.iterations_max >= 1 &&
    shape.scale > 0 &&
    shape.r_sq_limit > 1 &&
    shape.d_f_iter_min >= 0
  );
}

/**
 * Compare all mathematical shape parameters.
 * @param {ShapeInputs} first - First shape.
 * @param {ShapeInputs} second - Second shape.
 * @returns {boolean} Whether the shape parameters are identical.
 */
function shapesAreEqual(first, second) {
  // WHY: Exact comparison preserves small changes at deep magnification
  //      and distinguishes signed zero, matching the Rust cache key.
  return Object.keys(first).every((key) => Object.is(first[key], second[key]));
}

/**
 * Get the current shape state (Independent snapshot)
 * @returns {ShapeInputs} Current shape state
 */
export function getShapeState() {
  // Return a new instance to avoid accidental mutations.
  return new ShapeInputs({ ...shapeState });
}

/**
 * Update shape state in a controlled manner.
 * @param {Object} newState - Partial updates to shape state.
 * @returns {boolean} Success status.
 */
export function updateShapeState(newState) {
  if (!newState || typeof newState !== "object" || Array.isArray(newState)) {
    console.error("ERROR Invalid shape state update:", newState);
    return false;
  }

  // REQ: Reject unknown parameters and nonnumeric values.
  // WHY: Prevent misspelled parameters and silent constructor defaults.
  for (const [key, value] of Object.entries(newState)) {
    if (!Object.hasOwn(shapeState, key) || !Number.isFinite(value)) {
      console.error("ERROR Invalid shape parameter:", key, value);
      return false;
    }
  }

  // Merge current state with new updates and create a new instance.
  const candidate = new ShapeInputs({ ...shapeState, ...newState });

  // REQ: Validate the complete candidate before committing any changes.
  if (!isValidShape(candidate)) {
    console.error("ERROR Invalid shape state:", candidate);
    return false;
  }

  // WHY: Avoid unnecessary notifications and geometry calculations.
  if (shapesAreEqual(shapeState, candidate)) {
    return true;
  }

  shapeState = candidate;
  eventBus.emit("shape-state-changed", Object.freeze(getShapeState()));

  return true;
}

/**
 * Reset shape state to defaults.
 */
export function resetShapeState() {
  const defaults = new ShapeInputs();

  // WHY: Resetting an already-default shape requires no recalculation.
  if (shapesAreEqual(shapeState, defaults)) {
    return;
  }

  shapeState = defaults;
  eventBus.emit("shape-state-changed", Object.freeze(getShapeState()));
}

/**
 * Subscribe to shape state changes.
 * @param {Function} callback - Function to call when state changes.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToShapeState(callback) {
    // REQ: Reject invalid callbacks at subscription time.
    if (typeof callback !== "function") {
        throw new TypeError("Shape state callback must be a function");
    }

    // WHY: Each subscriber receives an independent snapshot.
    //      Changes made by one subscriber cannot affect another.
    return eventBus.subscribe("shape-state-changed", shape => {
        callback(new ShapeInputs(shape));
    });
}
