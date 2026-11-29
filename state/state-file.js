// state/state-file.js
// Manages FileState for the MandArt Web application.
//
// Contract:
// - Valid partial updates preserve all other file properties.
// - Invalid updates leave the entire state unchanged.
// - Unchanged file properties do not trigger notifications.
// - Subscribers receive independent snapshots.
// - Preserve file source and loaded artwork metadata.
// - Preserve unsaved-change tracking.
// - Do not modify caller-supplied update objects.

import { eventBus } from "../utils/event-bus.js";
import FileState from "../models/FileState.js";

// Initialize internal state using the model defaults.
let fileState = new FileState();

/* =========================
   VALIDATION & COMPARISON
========================= */

/**
 * Validate the complete candidate file state.
 * @param {FileState} state - Candidate file state.
 * @returns {boolean} Whether the file state is valid.
 */
function isValidFileState(state) {
    return (
        typeof state.currentFilename === "string" &&
        (
            state.source === null ||
            typeof state.source === "string"
        ) &&
        (
            state.lastLoadedJson === null ||
            typeof state.lastLoadedJson === "string"
        ) &&
        (
            state.lastLoaded === null ||
            (
                typeof state.lastLoaded === "object" &&
                !Array.isArray(state.lastLoaded)
            )
        ) &&
        typeof state.isModified === "boolean" &&
        Array.isArray(state.catalog) &&
        (
            state.selectedCatalogItem === null ||
            (
                typeof state.selectedCatalogItem === "object" &&
                !Array.isArray(state.selectedCatalogItem)
            )
        )
    );
}

/**
 * Compare JSON-compatible file metadata.
 * @param {*} first - First value.
 * @param {*} second - Second value.
 * @returns {boolean} Whether the values are identical.
 */
function fileValuesAreEqual(first, second) {
    if (Object.is(first, second)) {
        return true;
    }

    if (
        first === null ||
        second === null ||
        typeof first !== "object" ||
        typeof second !== "object"
    ) {
        return false;
    }

    if (Array.isArray(first) !== Array.isArray(second)) {
        return false;
    }

    if (
        Array.isArray(first) &&
        first.length !== second.length
    ) {
        return false;
    }

    const firstKeys = Object.keys(first);
    const secondKeys = Object.keys(second);

    return (
        firstKeys.length === secondKeys.length &&
        firstKeys.every(
            (key) =>
                Object.hasOwn(second, key) &&
                fileValuesAreEqual(first[key], second[key])
        )
    );
}

/**
 * Freeze nested file metadata.
 * @param {*} value - Value to protect.
 * @returns {*} Protected value.
 */
function freezeFileMetadata(value) {
    if (
        value !== null &&
        typeof value === "object" &&
        !Object.isFrozen(value)
    ) {
        Object.values(value).forEach(freezeFileMetadata);
        Object.freeze(value);
    }

    return value;
}

/**
 * Notify subscribers using a protected state snapshot.
 */
function notifyFileStateChanged() {
    const snapshot = freezeFileMetadata(getFileState());

    eventBus.emit("file-state-changed", snapshot);
}

/* =========================
   GETTERS
========================= */

/**
 * Get the current filename.
 * @returns {string} Current filename.
 */
export function getCurrentFilename() {
    return fileState.currentFilename;
}

/**
 * Get the current file state (Independent deep snapshot).
 * @returns {FileState} Current file state.
 */
export function getFileState() {
    return new FileState(fileState);
}

/**
 * Get the display label for the current file.
 * @returns {string} File display label.
 */
export function getFileLabel() {
    const state = getFileState();
    let name = state.currentFilename;

    if (name && name.startsWith("http")) {
        // Extract filename from URL: take the last segment
        // and remove the extension.
        name = name.split("/").pop().replace(/\.[^/.]+$/, "");
    }

    return name || "MandArt";
}

/* =========================
   SETTERS
========================= */

/**
 * Set the filename in the file state.
 * @param {string} filename - Current filename.
 * @returns {boolean} Success status.
 */
export function setCurrentFilename(filename) {
    // REQ: Use centralized validation and notification.
    return updateFileState({
        currentFilename: filename,
    });
}

/* =========================
   CENTRAL UPDATE FUNCTION
========================= */

/**
 * Update file state in a controlled manner.
 * @param {Object} updates - Partial file state updates.
 * @returns {boolean} Success status.
 */
export function updateFileState(updates) {
    if (
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates)
    ) {
        console.error("ERROR Invalid file state update:", updates);
        return false;
    }

    // REQ: Reject unknown properties and undefined values.
    for (const [key, value] of Object.entries(updates)) {
        if (
            !Object.hasOwn(fileState, key) ||
            value === undefined
        ) {
            console.error("ERROR Invalid file property:", key, value);
            return false;
        }
    }

    let candidate;

    try {
        // Merge current state with new updates.
        // WHY: Preserve omitted properties without modifying
        //      the caller's update object.
        const merged = {
            ...fileState,
            ...updates,
        };

        // REQ: Validate before model construction so invalid
        //      values cannot be silently replaced by defaults.
        if (!isValidFileState(merged)) {
            console.error("ERROR Invalid file state:", merged);
            return false;
        }

        candidate = new FileState(merged);
    } catch (error) {
        console.error("ERROR Unable to construct file state:", error);
        return false;
    }

    // WHY: Avoid unnecessary notifications for unchanged state.
    if (fileValuesAreEqual(fileState, candidate)) {
        return true;
    }

    fileState = candidate;

    notifyFileStateChanged();

    return true;
}

/* =========================
   RESET & SUBSCRIBE
========================= */

/**
 * Reset file state to model defaults.
 */
export function resetFileState() {
    const defaults = new FileState();

    // WHY: Resetting an already-default state requires
    //      no additional notification.
    if (fileValuesAreEqual(fileState, defaults)) {
        return;
    }

    fileState = defaults;
    notifyFileStateChanged();
}

/**
 * Subscribe to file state changes.
 * @param {Function} callback - Function to call when state changes.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToFileState(callback) {
    // REQ: Reject invalid callbacks at subscription time.
    if (typeof callback !== "function") {
        throw new TypeError("File state callback must be a function");
    }

    // WHY: Each subscriber receives an independent editable snapshot.
    return eventBus.subscribe("file-state-changed", (snapshot) => {
        callback(
            snapshot
                ? new FileState(snapshot)
                : getFileState()
        );
    });
}

/* =========================
   FILE SELECTION & LOADING
========================= */

/**
 * Handle browser-based file reading.
 * @param {File} file - Selected local file.
 */
function handleFileLoading(file) {
    // OBS: FileReader is available in the browser, not Node.js.
    // TODO: Consolidate file reading in the file-loading service
    //       when browser integration is verified.
    if (typeof FileReader === "undefined") {
        return;
    }

    const reader = new FileReader();

    reader.onload = function () {
        console.log("File loaded successfully.");
    };

    reader.readAsText(file);
}

// Listen for new file selection events.
// REQ: Preserve the existing file-selection capability.
eventBus.subscribe("file-selected", ({ file } = {}) => {
    if (!file || typeof file.name !== "string") {
        console.error("ERROR Invalid selected file:", file);
        return;
    }

    console.log(`File selected: ${file.name}`);

    if (setCurrentFilename(file.name)) {
        handleFileLoading(file);
    }
});
