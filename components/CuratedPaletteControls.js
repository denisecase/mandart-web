// ============================================================
// components/CuratedPaletteControls.js
// ============================================================
//
// WHAT: Render and connect curated artistic palette controls.
//
// WHY: Let users preview and apply curated palettes without
//      leaving the current artwork.
//
// REQ: Use native accessible buttons.
// REQ: Provide descriptive accessible names.
// REQ: Preserve original palette color definitions.
// REQ: Respect individual palette locks.
// REQ: Disable application until artwork inputs are available.
// REQ: Prevent duplicate initialization.
// REQ: Do not directly request canvas rendering.
// ============================================================

import { CURATED_PALETTES } from "../data/curated-palettes.js";

import {
    getOriginalColorInputs,
    applyCuratedPalette,
} from "../services/actions-palette.js";

import {
    getColorState,
} from "../state/state-color-inputs.js";

import {
    subscribeToStateChanges,
} from "../state/state-all.js";

const initializedContainers = new WeakSet();

/**
 * Create a curated palette preview button.
 *
 * @param {Object} palette - Curated palette definition.
 * @returns {HTMLButtonElement}
 */
function createPaletteButton(palette) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "curated-palette-btn";

    button.dataset.paletteId = palette.id;

    button.setAttribute(
        "aria-label",
        `Apply ${palette.name} palette`,
    );

    button.title = `Apply ${palette.name} palette`;

    const name = document.createElement("span");

    name.className = "curated-palette-name";
    name.textContent = palette.name;

    const swatches = document.createElement("span");

    swatches.className = "curated-palette-swatches";

    // WHY: The button already has an accessible name.
    //      Swatches provide a visual preview.

    swatches.setAttribute("aria-hidden", "true");

    for (const color of palette.colors) {
        const swatch = document.createElement("span");

        swatch.className = "curated-palette-swatch";
        swatch.style.backgroundColor = color;

        swatches.appendChild(swatch);
    }

    button.append(name, swatches);

    button.addEventListener("click", () => {
        applyCuratedPalette(palette.id);
    });

    return button;
}

/**
 * Initialize curated palette controls.
 */
export function initCuratedPaletteControls() {
    const container =
        document.getElementById("curatedPaletteList");

    if (
        !container ||
        initializedContainers.has(container)
    ) {
        return;
    }

    const fragment = document.createDocumentFragment();

    for (const palette of CURATED_PALETTES) {
        fragment.appendChild(
            createPaletteButton(palette),
        );
    }

    container.replaceChildren(fragment);

    function updateAvailability() {
        const available =
            getOriginalColorInputs() !== null &&
            getColorState().hues.length > 0;

        for (const button of container.querySelectorAll(
            ".curated-palette-btn",
        )) {
            button.disabled = !available;
        }
    }

    subscribeToStateChanges(updateAvailability);

    updateAvailability();

    initializedContainers.add(container);
}
