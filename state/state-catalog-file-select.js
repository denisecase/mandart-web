// state/state-catalog-file-select.js
// Manages catalog artwork selection for MandArt Web.
//
// Contract:
// - Preserve the selected catalog artwork URL.
// - Represent no selection using null.
// - Reject invalid selection values.
// - Notify subscribers only when selection changes.
// - Synchronize selection with file state.
// - Prevent duplicate initialization listeners.

import { eventBus } from "../utils/event-bus.js";
import CatalogSelection from "../models/CatalogSelection.js";

import {
    getFileState,
    updateFileState,
} from "./state-file.js";

// Initialize internal state using the model defaults.
let selectionState = new CatalogSelection();

// WHY: Repeated initialization must not register duplicate listeners.
let unsubscribeFileState = null;

/* =========================
   VALIDATION
========================= */

/**
 * Validate a catalog selection.
 * @param {string|null} fileUrl - Selected artwork URL.
 * @returns {boolean} Whether the selection is valid.
 */
function isValidSelection(fileUrl) {
    return (
        fileUrl === null ||
        (
            typeof fileUrl === "string" &&
            fileUrl.trim() !== ""
        )
    );
}

/* =========================
   GETTERS
========================= */

/**
 * Get the currently selected catalog item URL.
 * @returns {string|null} The selected file URL or null if none selected.
 */
export function getCatalogSelection() {
    return selectionState.getSelectedFile();
}

/* =========================
   SETTERS
========================= */

/**
 * Set the selected catalog item.
 * @param {string|null} fileUrl - The URL of the selected file or null to reset.
 * @returns {boolean} Success status.
 */
export function setCatalogSelection(fileUrl) {
    if (!isValidSelection(fileUrl)) {
        console.error("ERROR Invalid catalog selection:", fileUrl);
        return false;
    }

    // WHY: Avoid unnecessary notifications for unchanged selection.
    if (Object.is(getCatalogSelection(), fileUrl)) {
        return true;
    }

    selectionState.setSelectedFile(fileUrl);

    // REQ: Catalog selection has its own notification event.
    // WHY: File metadata changes do not necessarily change selection.
    eventBus.emit(
        "catalog-selection-changed",
        getCatalogSelection()
    );

    return true;
}

/* =========================
   RESET & SUBSCRIBE
========================= */

/**
 * Reset catalog selection state.
 */
export function resetCatalogSelection() {
    setCatalogSelection(null);
}

/**
 * Subscribe to catalog selection changes.
 * @param {Function} callback - Function to call when selection changes.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToCatalogSelection(callback) {
    // REQ: Reject invalid callbacks at subscription time.
    if (typeof callback !== "function") {
        throw new TypeError(
            "Catalog selection callback must be a function"
        );
    }

    // WHY: Selection is a primitive string or null.
    //      Independent object snapshots are unnecessary.
    return eventBus.subscribe(
        "catalog-selection-changed",
        callback
    );
}

/* =========================
   FILE STATE SYNCHRONIZATION
========================= */

/**
 * Synchronize catalog selection with the current file state.
 *
 * If the file came from the catalog, preserve its URL.
 * Otherwise, clear the catalog selection.
 */
function synchronizeWithFileState() {
    const state = getFileState();

    if (
        state.source === "catalog" &&
        state.currentFilename
    ) {
        setCatalogSelection(state.currentFilename);
    } else {
        resetCatalogSelection();
    }
}

/* =========================
   CATALOG SELECTION INITIALIZATION
========================= */

/**
 * Initialize catalog selection synchronization.
 *
 * REQ: Preserve catalog identity independently of UI controls.
 * REQ: Register file-state synchronization only once.
 */
export function initCatalogSelection() {
    if (unsubscribeFileState === null) {
        unsubscribeFileState = eventBus.subscribe(
            "file-state-changed",
            synchronizeWithFileState
        );

        synchronizeWithFileState();
    }
}
