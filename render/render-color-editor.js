import {
  getColorState,
  subscribeToColorState,
} from "../state/state-color-inputs.js";
import { getUIElement } from "../globals.js";
import { ColorEditorRow } from "../components/ColorEditorRow.js";
import { rgbToHex } from "../utils/color-utils.js";
import { isColorLocked } from "../state/state-palette-locks.js";
import { initPaletteReorderControls } from "../components/PaletteReorderControls.js";

import { eventBus } from "../utils/event-bus.js";

let renderAttemptCount = 0;
const MAX_RENDER_ATTEMPTS = 3;

export function initRenderColorEditor() {
  // Subscribe to state changes so that renderColorEditor() is called whenever the state updates.
  subscribeToColorState(renderColorEditor);
  // WHY: Lock-only reordering may not change rendered RGB inputs.
  eventBus.subscribe("palette-locks-changed", renderColorEditor);
  // Initial render (with slight delay for the DOM to settle).
  setTimeout(() => renderColorEditor(), 100);
}

export function renderColorEditor() {
  const colorState = getColorState();
  // Update mand color picker display
  const mandColorPicker = getUIElement("mandColorPicker");
  if (mandColorPicker && colorState.mand_color) {
    // WHY: Preserve active native color picker interaction.
    const hex = rgbToHex(...colorState.mand_color);

    if (mandColorPicker.value !== hex) {
      mandColorPicker.value = hex;
    }
  }

  // Render the hue list.
  const hueListElement = getUIElement("hueList");
  if (!hueListElement) {
    renderAttemptCount++;
    if (renderAttemptCount < MAX_RENDER_ATTEMPTS) {
      setTimeout(renderColorEditor, 500);
    }
    return;
  }
  renderAttemptCount = 0;

  const reorderController = initPaletteReorderControls(hueListElement);

  // WHY: Rebuilding the hue list destroys active native color
  //      pickers and interrupts continuous mouse interaction.
  // REQ: Preserve existing controls when the palette size
  //      is unchanged.
  // REQ: Synchronize colors without replacing DOM elements.

  const existingRows = hueListElement.querySelectorAll(".hue-row");

  if (
    colorState.hues.length > 0 &&
    existingRows.length === colorState.hues.length &&
    Array.from(existingRows).every(
      (row) =>
        row.querySelector(".color-picker") &&
        row.querySelector(".color-lock-btn"),
    )
  ) {
    existingRows.forEach((row, index) => {
      const hue = colorState.hues[index];

      const picker = row.querySelector(".color-picker");

      const hex = rgbToHex(hue[1], hue[2], hue[3]);

      // WHY: Avoid disturbing an active native picker
      //      when its displayed value is already correct.
      if (picker.value !== hex) {
        picker.value = hex;
      }

      const lockBtn = row.querySelector(".color-lock-btn");
      const locked = isColorLocked(index);

      if (lockBtn.getAttribute("aria-pressed") !== String(locked)) {
        lockBtn.setAttribute("aria-pressed", String(locked));

        lockBtn.title = locked
          ? "Unlock color"
          : "Lock color during randomization";

        lockBtn.innerHTML = locked
          ? '<i class="fas fa-lock" aria-hidden="true"></i>'
          : '<i class="fas fa-lock-open" aria-hidden="true"></i>';
      }
    });

    return;
  }

  // WHY: Adding or deleting colors changes the palette
  //      structure and requires rebuilding the hue list.
  reorderController.cancel();
  hueListElement.innerHTML = "";

  if (colorState.hues && colorState.hues.length > 0) {
    colorState.hues.forEach((hue, index) => {
      try {
        const row = new ColorEditorRow({ index, hue });
        hueListElement.appendChild(row.getElement());
      } catch (error) {
        console.error("Error rendering hue row:", error);
      }
    });
  } else {
    const noHuesMsg = document.createElement("div");
    noHuesMsg.textContent =
      'No colors defined. Click "Add Color" to add your first color.';
    hueListElement.appendChild(noHuesMsg);
  }

}
