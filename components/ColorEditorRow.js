// components/ColorEditorRow.js
// Color Editor Row component for MandArt Web application

import { rgbToHex } from "../utils/color-utils.js";
import { eventBus } from "../utils/event-bus.js";
import {
  getColorState,
  updateColorState,
} from "../state/state-color-inputs.js";
import {
  isColorLocked,
  toggleColorLock,
  removeColorLock,
} from "../state/state-palette-locks.js";
import { synchronizeHistoryLocks } from "../state/state-color-history.js";
import { duplicatePaletteColor } from "../services/actions-palette.js";

/**
 * Class representing a color editor row
 */
export class ColorEditorRow {
  /**
   * Create a color editor row
   * @param {Object} config - Configuration for the row
   * @param {number} config.index - Index of the hue in the list
   * @param {Array<number>} config.hue - Hue array [num, r, g, b]
   */
  constructor({ index, hue }) {
    this.index = index;
    this.hue = hue;
    this.element = this.createRowElement();
  }

  /**
   * Create the row element
   * @returns {HTMLElement} The row element
   */
  createRowElement() {
    const row = document.createElement("div");
    row.className = "hue-row";
    row.dataset.index = this.index;

    // Create accessible pointer and keyboard drag handle.
    const dragHandle = document.createElement("button");

    dragHandle.type = "button";
    dragHandle.className = "drag-handle";

    dragHandle.setAttribute(
      "aria-label",
      `Reorder palette color ${this.index + 1}`,
    );

    dragHandle.setAttribute("aria-pressed", "false");

    dragHandle.setAttribute("aria-describedby", "paletteReorderInstructions");

    dragHandle.title = "Drag or use keyboard to reorder";

    // Add grip lines
    for (let i = 0; i < 3; i++) {
      const gripLine = document.createElement("span");
      gripLine.className = "grip-line";
      dragHandle.appendChild(gripLine);
    }

    // Create color picker
    const colorPicker = document.createElement("input");
    colorPicker.type = "color";

    // REQ: Each palette color must have an accessible name.
    colorPicker.setAttribute("aria-label", `Palette color ${this.index + 1}`);
    colorPicker.className = "color-picker";
    colorPicker.value = rgbToHex(this.hue[1], this.hue[2], this.hue[3]); // Correct color display

    // Create palette lock button.
    //
    // WHY: Protect selected colors during randomization.
    // REQ: Use native accessible button semantics.

    const lockBtn = document.createElement("button");

    lockBtn.type = "button";
    lockBtn.className = "color-lock-btn";

    lockBtn.setAttribute(
      "aria-label",
      `Lock palette color ${this.index + 1} during randomization`,
    );

    function renderLockButton(locked) {
      lockBtn.setAttribute("aria-pressed", String(locked));

      lockBtn.title = locked
        ? "Unlock color"
        : "Lock color during randomization";

      lockBtn.innerHTML = locked
        ? '<i class="fas fa-lock" aria-hidden="true"></i>'
        : '<i class="fas fa-lock-open" aria-hidden="true"></i>';
    }

    renderLockButton(isColorLocked(this.index));

    lockBtn.addEventListener("click", () => {
      const locked = toggleColorLock(this.index);

      // WHY: Locking is editing metadata, not a new
      //      artistic interpretation requiring an Undo step.
      synchronizeHistoryLocks();
      renderLockButton(locked);

      // WHY: Establish a new reference for live palette adjustments.
      eventBus.emit("palette-locks-changed");
    });

    // REQ: Duplicate the selected color immediately below
    //      its original position without copying its lock.

    const copyBtn = document.createElement("button");

    copyBtn.type = "button";
    copyBtn.className = "copy-color-btn fas fa-copy";

    copyBtn.setAttribute(
      "aria-label",
      `Duplicate palette color ${this.index + 1}`,
    );

    copyBtn.title = "Duplicate color below";

    copyBtn.addEventListener("click", () => {
      if (duplicatePaletteColor(this.index)) {
        // WHY: Adding a color rebuilds the palette rows.
        //      Restore focus to the newly inserted entry.
        document
          .querySelector(
            `#hueList .hue-row[data-index="${this.index + 1}"] .drag-handle`,
          )
          ?.focus({ preventScroll: true });

        const status = document.getElementById("paletteReorderStatus");

        if (status) {
          status.textContent = `Color duplicated at position ${this.index + 2}.`;
        }
      }
    });

    // Create delete button
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn fas fa-trash";
    deleteBtn.setAttribute("aria-label", "Delete this color");
    deleteBtn.title = "Delete color";

    // Attach event listeners
    //
    // REQ: Support continuous native color picker interaction.
    // REQ: Preserve the current palette entry numbering.
    // WHY: Reused DOM rows must read current state rather
    //      than their original construction-time hue values.
    colorPicker.addEventListener("input", (event) => {
      const newColor = event.target.value;

      const colorState = getColorState();
      const currentHue = colorState.hues[this.index];

      if (!currentHue) {
        return;
      }

      colorState.hues[this.index] = [
        currentHue[0],
        ...this._hexToRgb(newColor),
      ];

      updateColorState({ hues: colorState.hues });
    });

    deleteBtn.addEventListener("click", () => {
      if (confirm(`Are you sure you want to delete this color?`)) {
        console.log(`Deleting color at index ${this.index}`);
        const colorState = getColorState();

        // WHY: Remove the corresponding editing metadata
        //      before committing the shorter palette.
        removeColorLock(this.index);

        colorState.hues.splice(this.index, 1);
        colorState.colors.splice(this.index, 1);
        updateColorState({ hues: colorState.hues });
      }
    });

    // REQ: Provide a non-drag pointer alternative.

    const moveControls = document.createElement("div");
    moveControls.className = "palette-move-controls";

    for (const direction of [-1, 1]) {
      const button = document.createElement("button");

      const name = direction < 0 ? "up" : "down";

      button.type = "button";
      button.dataset.paletteMove = String(direction);

      button.textContent = direction < 0 ? "↑" : "↓";

      button.setAttribute(
        "aria-label",
        `Move palette color ${this.index + 1} ${name}`,
      );

      button.title = `Move color ${name}`;

      button.disabled =
        direction < 0
          ? this.index === 0
          : this.index === getColorState().hues.length - 1;

      moveControls.appendChild(button);
    }

    // Add elements to row
    row.appendChild(dragHandle);
    row.appendChild(colorPicker);
    row.appendChild(lockBtn);
    row.appendChild(moveControls);

    // WHY: Group related palette editing actions vertically.
    const editControls = document.createElement("div");
    editControls.className = "palette-edit-controls";

    editControls.append(copyBtn, deleteBtn);

    row.appendChild(editControls);

    return row;
  }

  /**
   * Convert hex color to RGB
   * @param {string} hex - Hex color value
   * @returns {Array<number>} RGB values [r, g, b]
   */
  _hexToRgb(hex) {
    const bigint = parseInt(hex.substring(1), 16);
    return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
  }

  /**
   * Get the row element
   * @returns {HTMLElement} The row element
   */
  getElement() {
    return this.element;
  }
}
