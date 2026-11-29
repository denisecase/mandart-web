// state/state-dropdown-file-select.js
// Manages catalog artwork selection for MandArt Web.
//
// Contract:
// - Preserve the selected catalog artwork URL.
// - Represent no selection using null.
// - Reject invalid selection values.
// - Notify subscribers only when selection changes.
// - Synchronize selection with file state.
// - Preserve browser dropdown functionality.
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
const initializedDropdowns = new WeakSet();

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

/**
 * Returns the label to display in the dropdown.
 * If a catalog file is selected, it returns the filename (without extension);
 * otherwise, it returns a placeholder "(Select File)".
 *
 * @returns {string} The label for the dropdown.
 */
export function getDropdownLabel() {
    const selectedFileUrl = getCatalogSelection();

    if (selectedFileUrl) {
        return selectedFileUrl
            .split("/")
            .pop()
            .replace(".mandart", "");
    }

    return "(Select File)";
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
 * Reset dropdown selection state.
 */
export function resetDropdownSelection() {
    setCatalogSelection(null);
}

/**
 * Subscribe to catalog selection changes.
 * @param {Function} callback - Function to call when selection changes.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToDropdownSelection(callback) {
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
        resetDropdownSelection();
    }
}

/* =========================
   DROPDOWN INITIALIZATION
========================= */

/**
 * Initialize dropdown file selection handling.
 *
 * Subscribe to file state changes so that when a file is loaded
 * from the catalog, the internal selection is updated.
 *
 * Connect the browser dropdown when it is available.
 */
export function initDropdownFileSelect() {
    // REQ: Register file-state synchronization only once.
    if (unsubscribeFileState === null) {
        unsubscribeFileState = eventBus.subscribe(
            "file-state-changed",
            synchronizeWithFileState
        );

        // WHY: A catalog file may already have been loaded
        //      before dropdown initialization.
        synchronizeWithFileState();
    }

    // OBS: State synchronization also works outside the browser.
    if (typeof document === "undefined") {
        return;
    }

    const fileSelect = document.getElementById("fileSelect");

    if (!fileSelect || initializedDropdowns.has(fileSelect)) {
        return;
    }

    fileSelect.addEventListener("change", () => {
        const selectedValue = fileSelect.value;

        if (selectedValue) {
            // REQ: Apply related file properties in one update.
            // WHY: Updating the filename separately would expose
            //      intermediate file state and duplicate notifications.
            updateFileState({
                currentFilename: selectedValue,
                source: "catalog",
                lastLoadedJson: null,
            });
        }
    });

    initializedDropdowns.add(fileSelect);
}
