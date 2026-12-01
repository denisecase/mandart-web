// ============================================================
// services/actions-palette.js
// ============================================================
//
// WHAT: Creative palette experimentation and restoration.
//
// WHY: Encourage artistic exploration without modifying
//      the underlying mathematical discovery.
//
// REQ: Modify color state only.
// REQ: Preserve mathematical geometry and file identity.
// REQ: Preserve palette size and ordering during randomization.
// REQ: Preserve Mand color during exterior palette randomization.
// REQ: Preserve color spacing during palette randomization.
// REQ: Restore original colors from the loaded artwork snapshot.
// REQ: Use centralized color state validation and notifications.
// REQ: Do not directly request canvas rendering.
// REQ: Do not access the DOM.
//
// OBS: The Rust engine can reuse cached mathematical geometry
//      when only artistic inputs change.
// ============================================================

import {
  getColorState,
  updateColorState,
} from "../state/state-color-inputs.js";

import { getFileState } from "../state/state-file.js";
import {
  getPaletteLocks,
  restorePaletteLocks,
} from "../state/state-palette-locks.js";

import { recordPaletteReorder } from "../state/state-color-history.js";

import { eventBus } from "../utils/event-bus.js";
import { reorderItems } from "../utils/gesture-reorder.js";
import { CURATED_PALETTES } from "../data/curated-palettes.js";
import { hexToRgb, transformColorHsv } from "../utils/color-utils.js";

/**
 * Retrieve the original artistic inputs for the current artwork.
 *
 * @returns {Object|null} Original color inputs, if available.
 */
export function getOriginalColorInputs() {
  const file = getFileState();
  const original = file.lastLoaded;

  // REQ: Never restore a previous artwork's palette
  //      while another artwork is being loaded.

  if (
    !original ||
    original.filename !== file.currentFilename ||
    !Array.isArray(original.colorInputs?.hues) ||
    original.colorInputs.hues.length === 0
  ) {
    return null;
  }

  return original.colorInputs;
}

/**
 * Randomize the exterior palette without changing geometry.
 *
 * @param {Function} random - Random number generator in [0, 1).
 * @returns {boolean} Success status.
 */
export function randomizePalette(random = Math.random) {
  const color = getColorState();

  if (color.hues.length === 0) {
    return false;
  }

  const randomChannel = () => Math.floor(random() * 256);

  // REQ: Preserve hue numbering, ordering, and count.
  // WHY: Only the artistic RGB components are randomized.

  const locks = getPaletteLocks();

  // REQ: Preserve locked palette entries exactly.
  // WHY: Let users retain selected colors while
  //      experimenting with the remaining palette.

  const hues = color.hues.map((hue, index) =>
    locks[index]
      ? [...hue]
      : [hue[0], randomChannel(), randomChannel(), randomChannel()],
  );

  // REQ: Partial update preserves all other color parameters.
  // REQ: State subscribers handle rendering automatically.

  return updateColorState({ hues });
}

/**
 * Restore the original artistic inputs of the loaded artwork.
 *
 * @returns {boolean} Success status.
 */
export function restoreOriginalColors() {
  const original = getOriginalColorInputs();

  if (!original) {
    return false;
  }

  // REQ: Restore only color inputs.
  // WHY: Reloading the picture definition would unnecessarily
  //      replace mathematical inputs and file state.

  return updateColorState(original);
}

/**
 * Sample an ordered RGB palette at a normalized position.
 *
 * WHY: Adapt curated palettes to the current artwork's
 *      palette size without adding or deleting colors.
 *
 * REQ: Preserve exact palette endpoints.
 * REQ: Interpolate between adjacent color stops.
 * REQ: Return integer RGB components.
 *
 * @param {string[]} colors - Ordered hexadecimal color stops.
 * @param {number} position - Normalized position in [0, 1].
 * @returns {number[]} Sampled RGB components.
 */
export function sampleCuratedPalette(colors, position) {
  const scaled = position * (colors.length - 1);

  const leftIndex = Math.floor(scaled);

  const rightIndex = Math.min(leftIndex + 1, colors.length - 1);

  const fraction = scaled - leftIndex;

  const left = hexToRgb(colors[leftIndex]);
  const right = hexToRgb(colors[rightIndex]);

  return ["r", "g", "b"].map((channel) =>
    Math.round(left[channel] + fraction * (right[channel] - left[channel])),
  );
}

/**
 * Apply a curated exterior palette to the current artwork.
 *
 * REQ: Preserve mathematical geometry.
 * REQ: Preserve palette size and ordering.
 * REQ: Preserve locked palette entries exactly.
 * REQ: Preserve Mand interior color and color spacing.
 * REQ: Commit the entire palette as one artistic edit.
 *
 * @param {string} paletteId - Stable curated palette identifier.
 * @returns {boolean} Success status.
 */
export function applyCuratedPalette(paletteId) {
  const palette = CURATED_PALETTES.find((item) => item.id === paletteId);

  if (!palette) {
    return false;
  }

  const color = getColorState();

  const count = color.hues.length;

  if (count === 0) {
    return false;
  }

  const locks = getPaletteLocks();

  const hues = color.hues.map((hue, index) => {
    if (locks[index]) {
      return [...hue];
    }

    // WHY: A single-color artwork receives the
    //      middle color of the curated palette.

    const position = count === 1 ? 0.5 : index / (count - 1);

    return [hue[0], ...sampleCuratedPalette(palette.colors, position)];
  });

  // REQ: One validated state update creates at most
  //      one history entry and one rendering request.

  return updateColorState({ hues });
}

/**
 * Apply global artistic adjustments to unlocked colors.
 *
 * REQ: Preserve mathematical geometry.
 * REQ: Preserve locked colors exactly.
 * REQ: Preserve Mand color and color spacing.
 * REQ: Preserve palette size and ordering.
 * REQ: Commit all adjustments as one artistic edit.
 *
 * @param {Object} adjustments - HSV adjustments.
 * @returns {boolean} Success status.
 */
export function adjustPaletteColors(
  { hueShift = 0, saturationFactor = 1, brightnessFactor = 1 } = {},
  referenceHues = null,
) {
  if (
    !Number.isFinite(hueShift) ||
    !Number.isFinite(saturationFactor) ||
    !Number.isFinite(brightnessFactor) ||
    saturationFactor < 0 ||
    brightnessFactor < 0
  ) {
    return false;
  }

  const color = getColorState();

  if (color.hues.length === 0) {
    return false;
  }

  const locks = getPaletteLocks();

  // WHY: Transform the reference palette rather than repeatedly
  //      transforming previously adjusted colors.
  const sourceHues = referenceHues ?? color.hues;

  if (sourceHues.length !== color.hues.length) {
    return false;
  }

  const hues = sourceHues.map((hue, index) => {
    if (locks[index]) {
      return [...color.hues[index]];
    }

    return [
      hue[0],
      ...transformColorHsv(hue.slice(1), {
        hueShift,
        saturationFactor,
        brightnessFactor,
      }),
    ];
  });

  return updateColorState({ hues });
}

/**
 * Apply color distribution and spacing parameters together.
 *
 * REQ: Preserve exterior palette and Mand color.
 * REQ: Preserve mathematical geometry.
 * REQ: Validate all parameters before committing.
 * REQ: Create at most one artistic history entry.
 *
 * @param {Object} spacing - Artistic spacing parameters.
 * @returns {boolean} Success status.
 */
export function applyColorSpacing({
  n_blocks,
  spacing_color_far,
  spacing_color_near,
  y_y_input,
} = {}) {
  const color = getColorState();

  if (color.hues.length === 0) {
    return false;
  }

  if (
    !Number.isInteger(n_blocks) ||
    n_blocks < 1 ||
    n_blocks > 100 ||
    !Number.isFinite(spacing_color_far) ||
    spacing_color_far <= 0 ||
    !Number.isFinite(spacing_color_near) ||
    spacing_color_near <= 0 ||
    !Number.isFinite(y_y_input) ||
    y_y_input < 0 ||
    y_y_input > 1
  ) {
    return false;
  }

  return updateColorState({
    n_blocks,
    spacing_color_far,
    spacing_color_near,
    y_y_input,
  });
}

/**
 * Move an exterior palette entry to a specified final index.
 *
 * REQ: Preserve palette size and exact RGB values.
 * REQ: Move palette locks with their associated colors.
 * REQ: Renumber hues to preserve the requested ordering.
 * REQ: Preserve mathematical geometry and file identity.
 * REQ: Record at most one artistic history transaction.
 * REQ: Reject invalid indices without modifying state.
 *
 * @param {number} fromIndex - Original zero-based index.
 * @param {number} toIndex - Final zero-based index.
 * @returns {boolean} Success status.
 */
export function reorderPalette(fromIndex, toIndex) {
  const color = getColorState();
  const previousLocks = getPaletteLocks();
  const count = color.hues.length;

  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= count ||
    toIndex >= count
  ) {
    return false;
  }

  if (fromIndex === toIndex) {
    return true;
  }

  const hues = reorderItems(color.hues, fromIndex, toIndex).map(
    (hue, index) => [index + 1, ...hue.slice(1)],
  );

  const locks = reorderItems(previousLocks, fromIndex, toIndex);

  // WHY: History and rendering subscribers must observe
  //      the reordered colors and their corresponding locks.

  restorePaletteLocks(locks);

  if (!updateColorState({ hues })) {
    restorePaletteLocks(previousLocks);
    return false;
  }

  // WHY: Identical RGB entries may change lock ordering
  //      without generating a color-state notification.
  // OBS: History ignores an already-recorded transaction.

  recordPaletteReorder();

  if (locks.some((locked, index) => locked !== previousLocks[index])) {
    eventBus.emit("palette-locks-changed");
  }

  return true;
}

/**
 * Duplicate an exterior palette color.
 *
 * REQ: Insert the duplicate immediately after the original.
 * REQ: Preserve exact RGB values.
 * REQ: Preserve existing palette locks.
 * REQ: Newly duplicated colors are unlocked.
 * REQ: Preserve mathematical geometry and file identity.
 * REQ: Commit duplication as one artistic history transaction.
 *
 * @param {number} index - Zero-based source palette index.
 * @returns {boolean} Success status.
 */
export function duplicatePaletteColor(index) {
  const color = getColorState();

  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= color.hues.length
  ) {
    return false;
  }

  const previousLocks = getPaletteLocks();

  const hues = color.hues.map((hue) => [...hue]);

  hues.splice(index + 1, 0, [...hues[index]]);

  const numberedHues = hues.map((hue, position) => [
    position + 1,
    ...hue.slice(1),
  ]);

  const locks = [...previousLocks];

  // REQ: The duplicate starts unlocked.
  locks.splice(index + 1, 0, false);

  // WHY: State subscribers must observe the correct lock
  //      associations when the expanded palette is committed.
  restorePaletteLocks(locks);

  if (!updateColorState({ hues: numberedHues })) {
    restorePaletteLocks(previousLocks);
    return false;
  }

  return true;
}
