// ============================================================
// services/save-artwork-pair.js
// ============================================================
// WHAT: Export matching MandArt and PNG files.
//
// WHY: Simplify contributions to MandArt-Discoveries.
//
// REQ: Use an identical filename stem for both files.
// REQ: Preserve full-resolution artwork.
// REQ: Preserve the existing timestamp naming convention.
// REQ: Ensure rendered artwork matches saved inputs.
// REQ: Reuse existing file-saving services.
// ============================================================

import { getFileLabel } from "../state/state-file.js";

import { saveMandArtFile } from "./save-mandart-file.js";
import { savePngFile } from "./save-png-file.js";

import { canSaveCurrentArtwork } from "./actions-collection.js";

/**
 * Download a matching artwork definition and PNG image.
 *
 * @returns {Promise<boolean>} Download initiation status.
 */
export async function saveArtworkPair() {
    if (!canSaveCurrentArtwork()) {
        window.alert(
            "Wait for the current artwork to finish rendering."
        );
        return false;
    }

    const label = getFileLabel() || "untitled";

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const filenameStem = `${label}_${timestamp}`;

    // REQ: Capture both files before yielding control.
    const results = await Promise.all([
        saveMandArtFile(undefined, filenameStem),
        savePngFile(filenameStem),
    ]);

    return results.every(Boolean);
}
