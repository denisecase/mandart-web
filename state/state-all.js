// state/state-all.js
// Centralized state management for MandArt Web application.
//
// Contract:
// - Delegate domain validation to individual state modules.
// - Return independent application-wide state snapshots.
// - Batch application-wide notifications during coordinated updates.
// - Preserve the static catalog when resetting mutable state.
// - Support explicit clearing of catalog selection.
// - Preserve the shared event bus.

import {
    getColorState,
    updateColorState,
    resetColorState,
    subscribeToColorState,
} from "./state-color-inputs.js";

import {
    getShapeState,
    updateShapeState,
    resetShapeState,
    subscribeToShapeState,
} from "./state-shape-inputs.js";

import {
    getFileState,
    updateFileState,
    resetFileState,
    subscribeToFileState,
} from "./state-file.js";

import { getCatalogState } from "./state-catalog.js"; // Static catalog

import {
    getCatalogSelection,
    setCatalogSelection,
    resetDropdownSelection,
    subscribeToDropdownSelection,
    initDropdownFileSelect,
} from "./state-dropdown-file-select.js";

// Import the centralized event bus from utils.
import { eventBus } from "../utils/event-bus.js";

export { eventBus }; // Export it for use in other modules.

// REQ: Only mutable state domains may be updated here.
// WHY: The static catalog has its own initialization lifecycle.
const MUTABLE_STATE_KEYS = [
    "color",
    "shape",
    "file",
    "catalogSelection",
];

// WHY: Coordinated updates may change several state domains.
//      Application-wide subscribers should receive the resulting
//      state once rather than a series of intermediate snapshots.
let updateDepth = 0;

const pendingNotifications = new Set();

/* =========================
   INITIALIZATION
========================= */

/**
 * Initialize centralized state coordination.
 */
export function initState() {
    // REQ: Keep catalog selection synchronized with file state.
    // OBS: Dropdown initialization is safe outside the browser
    //      and prevents duplicate listener registration.
    initDropdownFileSelect();

    // TODO: Restore state from persistent storage when implemented.
}

/* =========================
   GETTERS
========================= */

/**
 * Get the entire application state (Independent deep snapshot).
 * @returns {Object} The current application state.
 */
export function getState() {
    const catalogSelection = getCatalogSelection();

    return {
        color: getColorState(),
        shape: getShapeState(),
        file: getFileState(),
        catalogSelection,

        // Catalog is static and never changes after successful load.
        catalog: getCatalogState(),

        // OBS: Preserve the existing property for compatibility.
        // REQ: Return the dropdown selection, not unrelated file state.
        dropdownFileSelection: catalogSelection,
    };
}

/* =========================
   NOTIFICATION COORDINATION
========================= */

/**
 * Handle a state change for an application-wide subscriber.
 * @param {Function} notify - Subscriber notification function.
 */
function handleStateChange(notify) {
    if (updateDepth > 0) {
        // WHY: A Set ensures that each subscription is notified
        //      only once during a coordinated update.
        pendingNotifications.add(notify);
        return;
    }

    notify();
}

/**
 * Execute coordinated state updates.
 * @param {Function} operation - State update operation.
 * @returns {*} Operation result.
 */
function batchStateChanges(operation) {
    updateDepth++;

    try {
        return operation();
    } finally {
        updateDepth--;

        // REQ: Nested coordinated updates share the outer batch.
        if (updateDepth === 0) {
            const notifications = [...pendingNotifications];

            pendingNotifications.clear();

            for (const notify of notifications) {
                notify();
            }
        }
    }
}

/**
 * Subscribe to application-wide state changes.
 * @param {Function} callback - Function to execute on state updates.
 * @returns {Function} Unsubscribe function.
 */
export function subscribeToStateChanges(callback) {
    // REQ: Reject invalid callbacks at subscription time.
    if (typeof callback !== "function") {
        throw new TypeError("Application state callback must be a function");
    }

    let active = true;

    // WHY: Every subscriber receives an independent state snapshot.
    const notify = () => {
        if (active) {
            callback(getState());
        }
    };

    const onChange = () => handleStateChange(notify);

    const unsubColor = subscribeToColorState(onChange);
    const unsubShape = subscribeToShapeState(onChange);
    const unsubFile = subscribeToFileState(onChange);
    const unsubCatalog = subscribeToDropdownSelection(onChange);

    return () => {
        if (!active) {
            return;
        }

        active = false;

        // REQ: Unsubscribed callbacks must not receive pending
        //      notifications from an unfinished update batch.
        pendingNotifications.delete(notify);

        unsubColor();
        unsubShape();
        unsubFile();
        unsubCatalog();
    };
}

/* =========================
   CENTRAL UPDATE FUNCTION
========================= */

/**
 * Update specific parts of the application state.
 * @param {Object} updates - Object containing state updates.
 * @returns {boolean} Whether all requested updates succeeded.
 */
export function updateState(updates) {
    if (
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates)
    ) {
        console.error("ERROR Invalid application state update:", updates);
        return false;
    }

    // REQ: Reject unknown application state domains before
    //      applying any individual domain updates.
    for (const key of Object.keys(updates)) {
        if (!MUTABLE_STATE_KEYS.includes(key)) {
            console.error("ERROR Invalid application state domain:", key);
            return false;
        }
    }

    return batchStateChanges(() => {
        let success = true;

        // WHY: Each state module owns its validation and
        //      atomic state update behavior.
        //
        // OBS: This coordinates notifications, not rollback
        //      across multiple independently managed domains.

        if (Object.hasOwn(updates, "color")) {
            if (!updateColorState(updates.color)) {
                success = false;
            }
        }

        if (Object.hasOwn(updates, "shape")) {
            if (!updateShapeState(updates.shape)) {
                success = false;
            }
        }

        if (Object.hasOwn(updates, "file")) {
            if (!updateFileState(updates.file)) {
                success = false;
            }
        }

        // REQ: Explicit null must clear catalog selection.
        // WHY: Truthiness checks would silently ignore null.
        if (Object.hasOwn(updates, "catalogSelection")) {
            if (!setCatalogSelection(updates.catalogSelection)) {
                success = false;
            }
        }

        return success;
    });
}

/* =========================
   RESET
========================= */

/**
 * Reset the entire mutable application state.
 */
export function resetState() {
    batchStateChanges(() => {
        resetColorState();
        resetShapeState();
        resetFileState();
        resetDropdownSelection();

        // REQ: Preserve the static discovery catalog.
        // WHY: Resetting artwork must not discard the available
        //      catalog entries or require another catalog download.
    });
}
