// ============================================================
// components/PaletteAdjustmentControls.js
// ============================================================
//
// WHAT: Accessible global artistic palette adjustments.
//
// WHY: Allow users to refine hue, saturation, and brightness
//      while preserving the mathematical discovery.
//
// REQ: Apply adjustments as one artistic history transaction.
// REQ: Preserve individual palette locks.
// REQ: Reset adjustment controls after successful application.
// REQ: Prevent cumulative transformations during slider movement.
// REQ: Prevent duplicate initialization.
// REQ: Do not directly request canvas rendering.
// ============================================================

import {
    adjustPaletteColors,
    getOriginalColorInputs,
} from "../services/palette-actions.js";

import {
    getColorState,
} from "../state/state-color-inputs.js";

import {
    subscribeToStateChanges,
} from "../state/state-all.js";

const initializedContainers = new WeakSet();

/**
 * Initialize global artistic adjustment controls.
 */
export function initPaletteAdjustmentControls() {
    const container = document.getElementById(
        "paletteAdjustmentControls",
    );

    if (
        !container ||
        initializedContainers.has(container)
    ) {
        return;
    }

    const hue = document.getElementById("globalHueShift");

    const saturation = document.getElementById(
        "globalSaturation",
    );

    const brightness = document.getElementById(
        "globalBrightness",
    );

    const hueDisplay = document.getElementById(
        "globalHueDisplay",
    );

    const saturationDisplay = document.getElementById(
        "globalSaturationDisplay",
    );

    const brightnessDisplay = document.getElementById(
        "globalBrightnessDisplay",
    );

    const applyButton = document.getElementById(
        "applyPaletteAdjustmentsBtn",
    );

    const resetButton = document.getElementById(
        "resetPaletteAdjustmentsBtn",
    );

    if (
        !hue ||
        !saturation ||
        !brightness ||
        !hueDisplay ||
        !saturationDisplay ||
        !brightnessDisplay ||
        !applyButton ||
        !resetButton
    ) {
        return;
    }

    function updateControls() {
        hueDisplay.value = `${hue.value}°`;

        saturationDisplay.value =
            `${saturation.value}%`;

        brightnessDisplay.value =
            `${brightness.value}%`;

        const changed =
            Number(hue.value) !== 0 ||
            Number(saturation.value) !== 100 ||
            Number(brightness.value) !== 100;

        const available =
            getOriginalColorInputs() !== null &&
            getColorState().hues.length > 0;

        applyButton.disabled = !available || !changed;

        resetButton.disabled = !changed;
    }

    function resetAdjustments() {
        hue.value = "0";
        saturation.value = "100";
        brightness.value = "100";

        updateControls();
    }

    for (const input of [hue, saturation, brightness]) {
        input.addEventListener("input", updateControls);
    }

    applyButton.addEventListener("click", () => {
        const success = adjustPaletteColors({
            hueShift: Number(hue.value),

            saturationFactor:
                Number(saturation.value) / 100,

            brightnessFactor:
                Number(brightness.value) / 100,
        });

        if (success) {
            resetAdjustments();
        }
    });

    resetButton.addEventListener(
        "click",
        resetAdjustments,
    );

    // WHY: Availability depends on the loaded artwork
    //      and its current exterior palette.

    subscribeToStateChanges(updateControls);

    updateControls();

    initializedContainers.add(container);
}
