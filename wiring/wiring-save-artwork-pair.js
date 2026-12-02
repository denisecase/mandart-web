// ============================================================
// wiring/wiring-save-artwork-pair.js
// ============================================================
// WHAT: Connect the Save Both button to paired artwork export.
// ============================================================

import { getUIElement } from "../globals.js";

import { saveArtworkPair } from "../services/save-artwork-pair.js";

export function initSaveArtworkPair() {
    const button = getUIElement("saveBothBtn");

    if (!button) {
        return;
    }

    button.addEventListener("click", async () => {
        await saveArtworkPair();
    });
}
