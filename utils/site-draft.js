// ============================================================
// utils/site-draft.js
// ============================================================
//
// WHAT: Prepare and validate draft mathematical site inputs.
//
// WHY: Separate inexpensive mathematical site editing from
//      expensive grid computation.
//
// REQ: Preserve editable numeric strings.
// REQ: Never round mathematical inputs for presentation.
// REQ: Do not modify committed mathematical state.
// REQ: Do not access the DOM.
// REQ: Do not invoke the mathematical engine.
//
// OBS: The current engine uses IEEE 754 double precision.
// OBS: String drafts preserve entered text, but conversion
//      to Number remains subject to engine precision limits.
// ============================================================

export const SITE_FIELDS = Object.freeze([
  "image_width",
  "image_height",
  "x_center",
  "y_center",
  "scale",
  "theta",
  "iterations_max",
  "r_sq_limit",
  "mand_power_real",
  "d_f_iter_min",
]);

// WHY: Match the existing shape state and Rust WASM API.

const U32_MAX = 4_294_967_295;
const I32_MIN = -2_147_483_648;
const I32_MAX = 2_147_483_647;

// REQ: Accept ordinary decimal and scientific notation.
//      Reject incomplete values and nondecimal numeric formats.

const DECIMAL_PATTERN =
  /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * Convert a committed mathematical site to editable strings.
 *
 * @param {Object} shape - Committed mathematical shape.
 * @returns {Object} Editable draft values.
 */
export function createSiteDraft(shape) {
  return Object.fromEntries(
    SITE_FIELDS.map((key) => [
      key,
      Object.is(shape[key], -0)
        ? "-0"
        : String(shape[key]),
    ]),
  );
}

/**
 * Parse a finite decimal number.
 *
 * @param {string} text - Editable numeric text.
 * @returns {number|null} Parsed number or null.
 */
export function parseSiteNumber(text) {
  if (typeof text !== "string") {
    return null;
  }

  const value = text.trim();

  if (!DECIMAL_PATTERN.test(value)) {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return null;
  }

  return number;
}

/**
 * Prepare draft mathematical inputs for validation
 * and eventual commitment.
 *
 * @param {Object} draft - Editable mathematical site.
 * @returns {Object} Parsed values and validation errors.
 */
export function validateSiteDraft(draft) {
  const values = {};
  const errors = {};

  for (const key of SITE_FIELDS) {
    const value = parseSiteNumber(draft[key]);

    if (value === null) {
      errors[key] = "Enter a valid finite number.";
    } else {
      values[key] = value;
    }
  }

  for (const key of ["image_width", "image_height"]) {
    if (
      Object.hasOwn(values, key) &&
      (
        !Number.isInteger(values[key]) ||
        values[key] < 1 ||
        values[key] > U32_MAX
      )
    ) {
      errors[key] = "Enter a positive integer dimension.";
    }
  }

  if (
    Object.hasOwn(values, "scale") &&
    values.scale <= 0
  ) {
    errors.scale = "Magnification must be positive.";
  }

  if (
    Object.hasOwn(values, "iterations_max") &&
    values.iterations_max < 1
  ) {
    errors.iterations_max =
      "Maximum iterations must be at least 1.";
  }

  if (
    Object.hasOwn(values, "r_sq_limit") &&
    values.r_sq_limit <= 1
  ) {
    errors.r_sq_limit =
      "Escape radius squared must be greater than 1.";
  }

  if (
    Object.hasOwn(values, "mand_power_real") &&
    (
      !Number.isInteger(values.mand_power_real) ||
      values.mand_power_real < I32_MIN ||
      values.mand_power_real > I32_MAX
    )
  ) {
    errors.mand_power_real =
      "Enter a valid integer exponent.";
  }

  if (
    Object.hasOwn(values, "d_f_iter_min") &&
    values.d_f_iter_min < 0
  ) {
    errors.d_f_iter_min =
      "Fractional iteration minimum must not be negative.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    values,
    errors,
  };
}

/**
 * Determine whether a valid draft changes the committed site.
 *
 * REQ: Use exact comparison rather than a numerical tolerance.
 *
 * @param {Object} draft - Editable site.
 * @param {Object} shape - Committed mathematical shape.
 * @returns {boolean} Whether mathematical inputs differ.
 */
export function hasSiteChanges(draft, shape) {
  const result = validateSiteDraft(draft);

  if (!result.valid) {
    return true;
  }

  return SITE_FIELDS.some(
    (key) => !Object.is(result.values[key], shape[key]),
  );
}

/**
 * Calculate a prospective zoom without modifying the site.
 *
 * @param {string} scaleText - Current draft magnification.
 * @param {number} multiplier - Zoom multiplier.
 * @param {"in"|"out"} direction - Zoom direction.
 * @returns {string|null} Updated draft magnification.
 */
export function zoomSiteScale(
  scaleText,
  multiplier,
  direction,
) {
  const scale = parseSiteNumber(scaleText);

  if (
    scale === null ||
    scale <= 0 ||
    !Number.isFinite(multiplier) ||
    multiplier <= 1 ||
    !["in", "out"].includes(direction)
  ) {
    return null;
  }

  const next = direction === "in"
    ? scale * multiplier
    : scale / multiplier;

  if (!Number.isFinite(next) || next <= 0) {
    return null;
  }

  return String(next);
}
