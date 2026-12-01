// ============================================================
// components/PaletteAdjustmentControls.js
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Accessible live global artistic palette adjustments.
// WHY: Allow users to refine hue, saturation, and brightness
//      while preserving the mathematical discovery.
//
// REQ: Apply adjustments immediately on slider input.
// REQ: Preserve individual palette locks.
// REQ: Preserve a reference palette during adjustment.
// REQ: Prevent cumulative transformations during slider movement.
// REQ: Reset restores the reference palette.
// REQ: Support existing artistic Undo and Redo.
// REQ: Prevent duplicate initialization.
// REQ: Do not directly request canvas rendering.
// ============================================================

import {
  adjustPaletteColors,
  getOriginalColorInputs,
} from "../services/palette-actions.js";

import { getColorState } from "../state/state-color-inputs.js";

import { subscribeToStateChanges, eventBus } from "../state/state-all.js";

const initializedContainers = new WeakSet();

/**
 * Initialize global artistic adjustment controls.
 */
export function initPaletteAdjustmentControls() {
  const container = document.getElementById("paletteAdjustmentControls");

  if (!container || initializedContainers.has(container)) {
    return;
  }

  const hue = document.getElementById("globalHueShift");

  const saturation = document.getElementById("globalSaturation");

  const brightness = document.getElementById("globalBrightness");

  const hueDisplay = document.getElementById("globalHueDisplay");

  const saturationDisplay = document.getElementById("globalSaturationDisplay");

  const brightnessDisplay = document.getElementById("globalBrightnessDisplay");

  const resetButton = document.getElementById("resetPaletteAdjustmentsBtn");

  if (
    !hue ||
    !saturation ||
    !brightness ||
    !hueDisplay ||
    !saturationDisplay ||
    !brightnessDisplay ||
    !resetButton
  ) {
    return;
  }

  // WHY: Preserve original RGB information while adjusting.
  // OBS: Saturation and brightness transformations are not
  //      always mathematically reversible.
  let referenceHues = null;
  let applyingAdjustment = false;

  function updateControls() {
    hueDisplay.value = `${hue.value}°`;

    saturationDisplay.value = `${saturation.value}%`;

    brightnessDisplay.value = `${brightness.value}%`;

    const changed =
      Number(hue.value) !== 0 ||
      Number(saturation.value) !== 100 ||
      Number(brightness.value) !== 100;

    const available =
      getOriginalColorInputs() !== null && getColorState().hues.length > 0;

    hue.disabled = !available;
    saturation.disabled = !available;
    brightness.disabled = !available;

    resetButton.disabled = !available || !changed;
  }

  function resetControlValues() {
    hue.value = "0";
    saturation.value = "100";
    brightness.value = "100";

    updateControls();
  }

  function applyAdjustments() {
    if (!referenceHues) {
      referenceHues = getColorState().hues;
    }

    applyingAdjustment = true;

    try {
      return adjustPaletteColors(
        {
          hueShift: Number(hue.value),

          saturationFactor: Number(saturation.value) / 100,

          brightnessFactor: Number(brightness.value) / 100,
        },
        referenceHues,
      );
    } finally {
      applyingAdjustment = false;
      updateControls();
    }
  }

  function resetAdjustments() {
    resetControlValues();

    if (referenceHues) {
      applyAdjustments();
    }

    referenceHues = null;
  }

  function synchronizeControls() {
    // WHY: Undo, Redo, palette selection, individual edits,
    //      and artwork loading establish a new reference.
    // REQ: Our own adjustments retain the existing reference.
    if (!applyingAdjustment) {
      referenceHues = null;
      resetControlValues();
    }

    updateControls();
  }

  for (const input of [hue, saturation, brightness]) {
    input.addEventListener("input", applyAdjustments);
  }

  resetButton.addEventListener("click", resetAdjustments);

  subscribeToStateChanges(synchronizeControls);

  eventBus.subscribe("palette-locks-changed", synchronizeControls);

  updateControls();

  initializedContainers.add(container);
}
