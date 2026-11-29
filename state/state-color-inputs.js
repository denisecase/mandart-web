// state/state-color-inputs.js IMPORTANT KEEP THIS LINE
// Manages Color Inputs state (CRUD for the ColorInputs model)
//
// Contract:
// - Valid partial updates preserve all other color parameters.
// - Invalid updates leave the entire state unchanged.
// - Unchanged color parameters do not trigger notifications.
// - Subscribers receive independent snapshots.
// - Hues are the authoritative exterior palette definition.
// - Colors and n_colors are derived from hues.
// - Mandelbrot interior color is independent of the exterior palette.
// - Mathematical precision is preserved without rounding.
// - State management does not access the DOM.
// - Color updates do not emit shape or file-loading notifications.

import { eventBus } from "../utils/event-bus.js";
import ColorInputs from "../models/ColorInputs.js";
import { hexToRgb } from "../utils/color-utils.js";

// Initialize internal state using the ColorInputs model; defaults are set by the model.
let colorState = new ColorInputs();

// REQ: Match the numerical representation used by the Rust WASM API.
// REF: mandart-engine-rust/mandart-wasm/src/api_types.rs
const U32_MAX = 4_294_967_295;

const SCALAR_KEYS = [
  "n_blocks",
  "spacing_color_far",
  "spacing_color_near",
  "y_y_input",
];

/* =========================
   VALIDATION & COMPARISON
========================= */

/**
 * Validate an RGB array.
 * @param {Array<number>} rgb - RGB components.
 * @returns {boolean} Whether the RGB values are valid.
 */
function isValidRgb(rgb) {
  return (
    Array.isArray(rgb) &&
    rgb.length === 3 &&
    Array.from(rgb).every(
      (value) => Number.isFinite(value) && value >= 0 && value <= 255,
    )
  );
}

/**
 * Validate hue definitions before model normalization.
 * @param {Array} hues - Supplied hue definitions.
 * @returns {boolean} Whether the hue definitions are valid.
 */
function areValidHues(hues) {
  if (!Array.isArray(hues)) {
    return false;
  }

  // WHY: Validate before normalization so malformed hue numbers
  //      or incomplete entries cannot be silently corrected.
  return Array.from(hues).every((hue) => {
    if (Array.isArray(hue)) {
      return (
        hue.length === 4 && Number.isFinite(hue[0]) && isValidRgb(hue.slice(1))
      );
    }

    if (!hue || typeof hue !== "object") {
      return false;
    }

    if (!Number.isFinite(hue.num)) {
      return false;
    }

    if (typeof hue.r === "string" && hue.r.startsWith("#")) {
      try {
        const { r, g, b } = hexToRgb(hue.r);
        return isValidRgb([r, g, b]);
      } catch {
        return false;
      }
    }

    return isValidRgb([hue.r, hue.g, hue.b]);
  });
}

/**
 * Validate the complete candidate color state.
 * @param {ColorInputs} color - Candidate color state.
 * @returns {boolean} Whether the color state is valid.
 */
function isValidColorState(color) {
  return (
    Number.isInteger(color.n_blocks) &&
    color.n_blocks >= 1 &&
    color.n_blocks <= U32_MAX &&
    Number.isFinite(color.spacing_color_far) &&
    color.spacing_color_far > 0 &&
    Number.isFinite(color.spacing_color_near) &&
    color.spacing_color_near > 0 &&
    Number.isFinite(color.y_y_input) &&
    color.y_y_input >= 0 &&
    color.y_y_input <= 1 &&
    isValidRgb(color.mand_color) &&
    areValidHues(color.hues) &&
    color.colors.every(isValidRgb) &&
    color.n_colors === color.hues.length &&
    color.n_colors === color.colors.length
  );
}

/**
 * Compare ordered numeric arrays, including nested arrays.
 * @param {Array} first - First array.
 * @param {Array} second - Second array.
 * @returns {boolean} Whether the arrays are identical.
 */
function arraysAreEqual(first, second) {
  return (
    first.length === second.length &&
    first.every((value, index) =>
      Array.isArray(value)
        ? Array.isArray(second[index]) && arraysAreEqual(value, second[index])
        : Object.is(value, second[index]),
    )
  );
}

/**
 * Compare all authoritative color parameters.
 * @param {ColorInputs} first - First color state.
 * @param {ColorInputs} second - Second color state.
 * @returns {boolean} Whether the color parameters are identical.
 */
function colorsAreEqual(first, second) {
  // WHY: Exact comparison preserves numerical precision
  //      and detects changes in palette ordering.
  //
  // WHY: Colors and n_colors are derived from hues.
  //      Comparing them separately would be redundant.
  return (
    SCALAR_KEYS.every((key) => Object.is(first[key], second[key])) &&
    arraysAreEqual(first.mand_color, second.mand_color) &&
    arraysAreEqual(first.hues, second.hues)
  );
}

/**
 * Notify subscribers using a protected state snapshot.
 */
function notifyColorStateChanged() {
  const snapshot = getColorState();

  // REQ: Protect nested arrays as well as the containing object.
  Object.freeze(snapshot.mand_color);

  snapshot.colors.forEach(Object.freeze);
  snapshot.hues.forEach(Object.freeze);

  Object.freeze(snapshot.colors);
  Object.freeze(snapshot.hues);
  Object.freeze(snapshot);

  eventBus.emit("color-state-changed", snapshot);
}

/* =========================
   GETTERS
========================= */

/**
 * Get the current color state (Independent deep snapshot).
 * @returns {ColorInputs} Current color state.
 */
export function getColorState() {
  // WHY: ColorInputs copies and normalizes its nested arrays.
  //      JSON serialization is unnecessary.
  return new ColorInputs(colorState);
}

/**
 * Get the number of blocks.
 * @returns {number}
 */
export function getNBlocks() {
  return getColorState().n_blocks;
}

/**
 * Get the far color spacing.
 * @returns {number}
 */
export function getSpacingColorFar() {
  return getColorState().spacing_color_far;
}

/**
 * Get the near color spacing.
 * @returns {number}
 */
export function getSpacingColorNear() {
  return getColorState().spacing_color_near;
}

/**
 * Get the Y-Y input adjustment.
 * @returns {number}
 */
export function getYYInput() {
  return getColorState().y_y_input;
}

/**
 * Get the Mandelbrot color.
 * @returns {Array<number>}
 */
export function getMandColor() {
  return getColorState().mand_color;
}

/**
 * Get the colors array.
 * @returns {Array<Array<number>>}
 */
export function getColors() {
  return getColorState().colors;
}

/**
 * Get the hues array.
 * @returns {Array<Array<number>>}
 */
export function getHues() {
  return getColorState().hues;
}

/* =========================
   SETTERS
========================= */

/**
 * Update the number of blocks.
 * @param {number|string} value
 * @returns {boolean} Success status.
 */
export function setNBlocks(value) {
  return updateColorState({ n_blocks: value });
}

/**
 * Update the far color spacing.
 * @param {number|string} value
 * @returns {boolean} Success status.
 */
export function setSpacingColorFar(value) {
  return updateColorState({ spacing_color_far: value });
}

/**
 * Update the near color spacing.
 * @param {number|string} value
 * @returns {boolean} Success status.
 */
export function setSpacingColorNear(value) {
  return updateColorState({ spacing_color_near: value });
}

/**
 * Update the Y-Y input adjustment.
 * @param {number|string} value
 * @returns {boolean} Success status.
 */
export function setYYInput(value) {
  return updateColorState({ y_y_input: value });
}

/**
 * Update the Mandelbrot interior color.
 * Accepts an RGB array, RGB object, or hexadecimal color string.
 * @param {Array<number>|Object|string} value - New interior color.
 * @returns {boolean} Success status.
 */
export function setMandColor(value) {
  // WHY: Support direct artistic control of the Mandelbrot
  //      interior independently of the exterior palette.
  if (typeof value === "string") {
    try {
      value = hexToRgb(value);
    } catch (error) {
      console.error("ERROR Invalid hexadecimal color:", value);
      return false;
    }
  }

  // REQ: Use centralized validation and change notification.
  return updateColorState({ mand_color: value });
}

/**
 * Update the hues array (complete replacement with deep copy).
 * @param {Array<Array<number>>} newHues
 * @returns {boolean} Success status.
 */
export function setHues(newHues) {
  // WHY: The central update function and model handle copying.
  return updateColorState({ hues: newHues });
}

/**
 * Append one or more hues to the existing hues array (deep copy).
 * @param {Array<Array<number>>} newHues - Array of hues to add.
 * @returns {boolean} Success status.
 */
export function appendHues(newHues) {
  // REQ: Validate supplied hues before changing the palette.
  if (!areValidHues(newHues)) {
    console.error("ERROR Invalid hues:", newHues);
    return false;
  }

  const currentHues = getHues();

  // WHY: Normalize incoming hues independently, then assign
  //      consecutive numbers after the existing palette.
  //      This prevents new hues from being inserted into
  //      the middle of the palette by the model's sorting.
  const incoming = new ColorInputs({ hues: newHues }).hues;

  const appended = incoming.map((hue, index) => [
    currentHues.length + index + 1,
    ...hue.slice(1),
  ]);

  return setHues([...currentHues, ...appended]);
}

/* =========================
   CENTRAL UPDATE FUNCTION
========================= */

/**
 * Update color state in a controlled manner.
 * Emits a notification only when authoritative color values change.
 * @param {Object} updates - Partial updates to the color state.
 * @returns {boolean} Success status.
 */
export function updateColorState(updates) {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    console.error("ERROR Invalid color state update:", updates);
    return false;
  }

  const normalizedUpdates = { ...updates };

  // REQ: Reject unknown parameters.
  for (const key of Object.keys(normalizedUpdates)) {
    if (!Object.hasOwn(colorState, key)) {
      console.error("ERROR Unknown color parameter:", key);
      return false;
    }
  }

  // WHY: HTML input controls supply numeric strings.
  //      Normalize them before constructing the candidate state.
  for (const key of SCALAR_KEYS) {
    if (Object.hasOwn(normalizedUpdates, key)) {
      const value = normalizedUpdates[key];

      if (
        typeof value !== "number" &&
        !(typeof value === "string" && value.trim() !== "")
      ) {
        console.error("ERROR Invalid color parameter:", key, value);
        return false;
      }

      normalizedUpdates[key] = Number(value);
    }
  }

  // REQ: Hues are the authoritative palette definition.
  // WHY: Complete definitions from the engine may also contain
  //      colors and n_colors, but the model derives these values.
  delete normalizedUpdates.colors;
  delete normalizedUpdates.n_colors;

  // REQ: Validate hue definitions before model normalization.
  if (
    Object.hasOwn(normalizedUpdates, "hues") &&
    !areValidHues(normalizedUpdates.hues)
  ) {
    console.error("ERROR Invalid hues:", normalizedUpdates.hues);
    return false;
  }

  // REQ: Validate the interior color representation.
  if (Object.hasOwn(normalizedUpdates, "mand_color")) {
    const value = normalizedUpdates.mand_color;

    if (value === null || typeof value !== "object") {
      console.error("ERROR Invalid Mandelbrot color:", value);
      return false;
    }

    const rgb = Array.isArray(value) ? value : [value.r, value.g, value.b];

    if (!isValidRgb(rgb)) {
      console.error("ERROR Invalid Mandelbrot color:", value);
      return false;
    }

    normalizedUpdates.mand_color = rgb;
  }

  let candidate;

  try {
    // Merge current state with new updates and create a new instance.
    candidate = new ColorInputs({
      ...colorState,
      ...normalizedUpdates,
    });
  } catch (error) {
    console.error("ERROR Unable to construct color state:", error);
    return false;
  }

  // REQ: Validate the complete candidate before committing any changes.
  if (!isValidColorState(candidate)) {
    console.error("ERROR Invalid color state:", candidate);
    return false;
  }

  // WHY: Avoid unnecessary rendering of unchanged color state.
  if (colorsAreEqual(colorState, candidate)) {
    return true;
  }

  colorState = candidate;

  // REQ: State management emits only the appropriate state event.
  //      UI updates and rendering are handled by subscribers.
  notifyColorStateChanged();

  return true;
}

/* =========================
   RESET & SUBSCRIBE
========================= */

/**
 * Reset color state to model defaults.
 */
export function resetColorState() {
  const defaults = new ColorInputs();

  // WHY: Resetting an already-default state requires no notification.
  if (colorsAreEqual(colorState, defaults)) {
    return;
  }

  colorState = defaults;
  notifyColorStateChanged();
}

/**
 * Subscribe to color state changes.
 * @param {Function} callback - Function to call when state changes.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToColorState(callback) {
  // REQ: Reject invalid callbacks at subscription time.
  if (typeof callback !== "function") {
    throw new TypeError("Color state callback must be a function");
  }

  // WHY: Each subscriber receives an independent snapshot.
  //      Changes made by one subscriber cannot affect another.
  return eventBus.subscribe("color-state-changed", (snapshot) => {
    // OBS: Some existing UI components emit this event without
    //      a payload. Preserve compatibility until wiring is verified.
    callback(snapshot ? new ColorInputs(snapshot) : getColorState());
  });
}
