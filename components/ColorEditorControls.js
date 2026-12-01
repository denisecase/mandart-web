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
} from "../services/actions-palette.js";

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

  // REQ: Apply valid spacing changes immediately.
  // REQ: Preserve mathematical geometry and palette colors.
  // REQ: Support Reset, Undo, and Redo.
  // REQ: Never commit incomplete or invalid numeric inputs.

  const resetSpacingButton = document.getElementById("resetColorSpacingBtn");

  if (
    resetSpacingButton &&
    nBlocks &&
    spacingColorFar &&
    spacingColorNear &&
    yYInput
  ) {
    const spacingInputs = [nBlocks, spacingColorFar, spacingColorNear, yYInput];

    let referenceSpacing = null;
    let applyingSpacing = false;

    function getSpacing() {
      const color = getColorState();

      return {
        n_blocks: color.n_blocks,
        spacing_color_far: color.spacing_color_far,
        spacing_color_near: color.spacing_color_near,
        y_y_input: color.y_y_input,
      };
    }

    function updateSpacingAvailability() {
      const available =
        getOriginalColorInputs() !== null && getColorState().hues.length > 0;

      for (const input of spacingInputs) {
        input.disabled = !available;
      }

      const changed =
        referenceSpacing !== null &&
        Object.entries(getSpacing()).some(
          ([key, value]) => value !== referenceSpacing[key],
        );

      resetSpacingButton.disabled = !available || !changed;
    }

    function applySpacingChanges() {
      const valid = spacingInputs.every(
        (input) => input.value.trim() !== "" && input.checkValidity(),
      );

      if (!valid) {
        return;
      }

      if (!referenceSpacing) {
        referenceSpacing = getSpacing();
      }

      applyingSpacing = true;

      try {
        applyColorSpacing({
          n_blocks: Number(nBlocks.value),
          spacing_color_far: Number(spacingColorFar.value),
          spacing_color_near: Number(spacingColorNear.value),
          y_y_input: Number(yYInput.value),
        });
      } finally {
        applyingSpacing = false;
        updateSpacingAvailability();
      }
    }

    function resetSpacing() {
      if (!referenceSpacing) {
        return;
      }

      applyingSpacing = true;

      try {
        if (applyColorSpacing(referenceSpacing)) {
          referenceSpacing = null;
          loadColorInputsFromState(getColorState());
        }
      } finally {
        applyingSpacing = false;
        updateSpacingAvailability();
      }
    }

    for (const input of spacingInputs) {
      input.addEventListener("input", applySpacingChanges);

      // WHY: Allow intermediate numeric input during typing,
      //      but restore committed values if editing ends invalid.
      input.addEventListener("blur", () => {
        if (input.value.trim() === "" || !input.checkValidity()) {
          loadColorInputsFromState(getColorState());
        }
      });
    }

    resetSpacingButton.addEventListener("click", resetSpacing);

    subscribeToStateChanges(() => {
      // WHY: External artistic changes establish a new reference.
      //      Our own spacing adjustments preserve the reference.
      if (!applyingSpacing) {
        referenceSpacing = null;
      }

      updateSpacingAvailability();
    });

    updateSpacingAvailability();
  }

  if (mandColorPicker) {
    // REQ: Support continuous Mand interior color editing.
    // WHY: Color state subscribers request rendering.
    //      No additional force-render event is necessary.
    mandColorPicker.addEventListener("input", (event) => {
      const newColor = hexToRgb(event.target.value);

      updateColorState({ mand_color: newColor });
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

  // REQ: Support standard Undo and Redo keyboard shortcuts.
  // REQ: Preserve native text editing shortcuts.
  // REQ: Do not intercept shortcuts inside modal dialogs.
  // REQ: Reuse existing artistic history operations.
  // REQ: Preserve mathematical geometry.

  undoButton.setAttribute(
    "aria-keyshortcuts",
    "Control+Z Meta+Z",
  );

  redoButton.setAttribute(
    "aria-keyshortcuts",
    "Control+Y Meta+Y Control+Shift+Z Meta+Shift+Z",
  );

  undoButton.title = "Undo (Ctrl+Z / Cmd+Z)";

  redoButton.title =
    "Redo (Ctrl+Y / Cmd+Shift+Z)";

  document.addEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      (!event.ctrlKey && !event.metaKey)
    ) {
      return;
    }

    const target = event.target;

    // WHY: Preserve native editing and dialog interactions.
    if (
      target instanceof HTMLElement &&
      (
        target.isContentEditable ||
        target.closest(
          "input:not([type='range']):not([type='color']), " +
          "textarea, select, dialog[open], [role='dialog']",
        )
      )
    ) {
      return;
    }

    // REQ: Do not modify artwork behind an open dialog.
    if (document.querySelector("dialog[open]")) {
      return;
    }

    const key = event.key.toLowerCase();

    const undo =
      key === "z" &&
      !event.shiftKey;

    const redo =
      (key === "y" && !event.shiftKey) ||
      (key === "z" && event.shiftKey);

    if (!undo && !redo) {
      return;
    }

    event.preventDefault();

    // WHY: Avoid traversing the entire history when
    //      a shortcut key is held down.
    if (event.repeat) {
      return;
    }

    // WHY: Reuse existing button handlers so history,
    //      palette controls, and lock indicators remain
    //      synchronized.
    if (undo && !undoButton.disabled) {
      undoButton.click();
    }

    if (redo && !redoButton.disabled) {
      redoButton.click();
    }
  });

  subscribeToColorHistory(updateAvailability);

  updateAvailability();
}
