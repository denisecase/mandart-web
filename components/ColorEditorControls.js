import { getUIElement } from "../globals.js";
import { eventBus } from "../state/state-all.js";
import {
  getColorState,
  updateColorState,
} from "../state/state-color-inputs.js";
import { hexToRgb } from "../utils/color-utils.js"; // Assumes you have a conversion function

import { subscribeToStateChanges } from "../state/state-all.js";

import {
  getOriginalColorInputs,
  randomizePalette,
  restoreOriginalColors,
  applyColorSpacing,
} from "../services/palette-actions.js";

import { loadColorInputsFromState } from "../services/load-color-inputs-from-state.js";
import {
  initColorHistory,
  canUndoColor,
  canRedoColor,
  undoColor,
  redoColor,
  subscribeToColorHistory,
} from "../state/state-color-history.js";

import { renderColorEditor } from "../render/render-color-editor.js";
import { initCuratedPaletteControls } from "./CuratedPaletteControls.js";

import { initPaletteAdjustmentControls } from "./PaletteAdjustmentControls.js";

export function initColorEditorControls() {
  // Creative palette experimentation.
  initPaletteActions();

  // Reversible artistic experimentation.
  initColorHistory();
  initColorHistoryControls();

  // Curated artistic palettes.
  initCuratedPaletteControls();

  // Global artistic color transformations.
  initPaletteAdjustmentControls();
  const mandColorPicker = getUIElement("mandColorPicker");
  const addColorBtn = getUIElement("addColorBtn");
  const nBlocks = getUIElement("nBlocks");
  const spacingColorFar = getUIElement("spacingColorFar");
  const spacingColorNear = getUIElement("spacingColorNear");
  const yYInput = getUIElement("yYInput");

  // Apply spacing parameters together.
  //
  // WHY: Avoid generating intermediate images and multiple
  //      history entries while editing individual parameters.

  const applySpacingButton = document.getElementById("applyColorSpacingBtn");

  if (
    applySpacingButton &&
    nBlocks &&
    spacingColorFar &&
    spacingColorNear &&
    yYInput
  ) {
    const spacingInputs = [nBlocks, spacingColorFar, spacingColorNear, yYInput];

    function updateSpacingAvailability() {
      const available =
        getOriginalColorInputs() !== null && getColorState().hues.length > 0;

      const valid = spacingInputs.every(
        (input) => input.value.trim() !== "" && input.checkValidity(),
      );

      applySpacingButton.disabled = !available || !valid;
    }

    for (const input of spacingInputs) {
      input.addEventListener("input", updateSpacingAvailability);
    }

    applySpacingButton.addEventListener("click", () => {
      const success = applyColorSpacing({
        n_blocks: Number(nBlocks.value),

        spacing_color_far: Number(spacingColorFar.value),

        spacing_color_near: Number(spacingColorNear.value),

        y_y_input: Number(yYInput.value),
      });

      if (success) {
        loadColorInputsFromState(getColorState());
      }
    });

    subscribeToStateChanges(updateSpacingAvailability);

    updateSpacingAvailability();
  }

  if (mandColorPicker) {
    // WHY: Commit the selected Mand interior color after
    //      the user finishes interacting with the picker.
    mandColorPicker.addEventListener("change", (event) => {
      console.log(
        "Mand color changed:!!!!!!!!!!!!!!!!!!!!!",
        event.target.value,
      );
      const newColor = hexToRgb(event.target.value);
      console.log("Mand color updated:", newColor);
      updateColorState({ mand_color: newColor });
      eventBus.emit("force-render-canvas");
    });
  }

  if (addColorBtn) {
    addColorBtn.addEventListener("click", () => {
      console.log("Add Color clicked.");
      // Get current state, then add a new hue.
      const colorState = getColorState();
      // Use a default color (e.g., black) and set its num to one more than current count.
      const newHue = [colorState.hues.length + 1, 0, 0, 0];
      // Create a new hues array.
      const updatedHues = [...colorState.hues, newHue];
      updateColorState({ hues: updatedHues });
      eventBus.emit("force-render-canvas");
    });
  }
}

/**
 * Initialize creative palette experimentation controls.
 *
 * REQ: Disable actions until their required inputs exist.
 * REQ: Preserve the original artwork and mathematical geometry.
 * REQ: Reuse existing color-state rendering subscriptions.
 */
function initPaletteActions() {
  const surpriseButton = document.getElementById("colorSurpriseBtn");

  const restoreButton = document.getElementById("restoreOriginalColorsBtn");

  if (!surpriseButton || !restoreButton) {
    return;
  }

  /**
   * Update action availability after application state changes.
   */
  function updateActionAvailability() {
    const color = getColorState();
    const original = getOriginalColorInputs();

    surpriseButton.disabled = !original || color.hues.length === 0;

    restoreButton.disabled = !original;
  }

  surpriseButton.addEventListener("click", () => {
    randomizePalette();
  });

  restoreButton.addEventListener("click", () => {
    if (restoreOriginalColors()) {
      // WHY: Synchronize the existing advanced color
      //      controls with the restored artistic inputs.
      loadColorInputsFromState(getColorState());
    }
  });

  // WHY: Newly loaded artwork establishes a new original
  //      palette and enables creative experimentation.
  subscribeToStateChanges(updateActionAvailability);

  updateActionAvailability();
}

/**
 * Initialize accessible artistic history controls.
 *
 * REQ: History operations update color state only.
 * REQ: Preserve the current artwork geometry.
 * REQ: Keep controls synchronized with history availability.
 */
function initColorHistoryControls() {
  const undoButton = document.getElementById("undoColorBtn");

  const redoButton = document.getElementById("redoColorBtn");

  if (!undoButton || !redoButton) {
    return;
  }

  function updateAvailability() {
    undoButton.disabled = !canUndoColor();
    redoButton.disabled = !canRedoColor();
  }

  function synchronizeControls() {
    loadColorInputsFromState(getColorState());

    // WHY: Restore palette lock indicators even when
    //      artistic RGB values did not change.
    renderColorEditor();
  }

  undoButton.addEventListener("click", () => {
    if (undoColor()) {
      synchronizeControls();
    }
  });

  redoButton.addEventListener("click", () => {
    if (redoColor()) {
      synchronizeControls();
    }
  });

  subscribeToColorHistory(updateAvailability);

  updateAvailability();
}
