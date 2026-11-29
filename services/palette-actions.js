// ============================================================
// services/palette-actions.js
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
import { getPaletteLocks } from "../state/state-palette-locks.js";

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
