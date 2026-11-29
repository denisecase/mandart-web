// ============================================================
// state/state-color-history.js
// ============================================================
//
// WHAT: Session-local artistic Undo and Redo history.
//
// WHY: Enable reversible artistic experimentation.
//
// REQ: Store color inputs and palette editing metadata only.
// REQ: Preserve mathematical geometry and file identity.
// REQ: Bound history memory consumption.
// REQ: Clear history when loading a new artwork.
// REQ: Do not record Undo or Redo as new artistic edits.
// REQ: Ignore duplicate state notifications.
// REQ: Do not access the DOM.
//
// OBS: History records color-state transactions rather than
//      large computational grids or rendered RGBA images.
// ============================================================

import {
    getColorState,
    updateColorState,
    subscribeToColorState,
} from "./state-color-inputs.js";

import {
    getPaletteLocks,
    restorePaletteLocks,
} from "./state-palette-locks.js";

import { eventBus } from "../utils/event-bus.js";

const MAX_HISTORY = 100;

let undoStack = [];
let redoStack = [];

let current = null;
let applyingHistory = false;
let unsubscribe = null;

/**
 * Capture the current artistic state.
 */
function captureSnapshot() {
    return {
        color: getColorState().toJSON(),
        locks: getPaletteLocks(),
    };
}

/**
 * Compare authoritative artistic input snapshots.
 */
function colorsAreEqual(first, second) {
    return JSON.stringify(first.color) ===
        JSON.stringify(second.color);
}

/**
 * Notify UI subscribers of history availability.
 */
function notifyHistoryChanged() {
    eventBus.emit("color-history-changed");
}

/**
 * Reset artistic history for the current artwork.
 */
export function resetColorHistory() {
    undoStack = [];
    redoStack = [];

    current = captureSnapshot();

    notifyHistoryChanged();
}

/**
 * Record an artistic state change.
 */
function recordColorChange() {
    if (applyingHistory) {
        return;
    }

    const next = captureSnapshot();

    if (!current) {
        current = next;
        return;
    }

    // WHY: Existing editor wiring may emit additional
    //      color-state notifications without actual changes.

    if (colorsAreEqual(current, next)) {
        current.locks = next.locks;
        return;
    }

    undoStack.push(current);

    if (undoStack.length > MAX_HISTORY) {
        undoStack.shift();
    }

    current = next;

    // REQ: A new edit invalidates the previous redo branch.
    redoStack = [];

    notifyHistoryChanged();
}

/**
 * Synchronize current editing metadata without creating
 * a new artistic history entry.
 */
export function synchronizeHistoryLocks() {
    if (current) {
        current.locks = getPaletteLocks();
    }
}

/**
 * Initialize artistic history recording.
 */
export function initColorHistory() {
    if (unsubscribe) {
        return;
    }

    resetColorHistory();

    unsubscribe = subscribeToColorState(recordColorChange);
}

/**
 * Determine whether Undo is available.
 */
export function canUndoColor() {
    return undoStack.length > 0;
}

/**
 * Determine whether Redo is available.
 */
export function canRedoColor() {
    return redoStack.length > 0;
}

/**
 * Apply an artistic history snapshot without recording
 * another history entry.
 */
function applySnapshot(snapshot) {
    applyingHistory = true;

    const previousLocks = getPaletteLocks();

    try {
        restorePaletteLocks(snapshot.locks);

        if (!updateColorState(snapshot.color)) {
            restorePaletteLocks(previousLocks);
            return false;
        }

        current = captureSnapshot();

        return true;
    } finally {
        applyingHistory = false;
    }
}

/**
 * Restore the previous artistic state.
 */
export function undoColor() {
    if (!canUndoColor()) {
        return false;
    }

    const previous = undoStack.at(-1);
    const present = captureSnapshot();

    if (!applySnapshot(previous)) {
        return false;
    }

    undoStack.pop();
    redoStack.push(present);

    notifyHistoryChanged();

    return true;
}

/**
 * Reapply the next artistic state.
 */
export function redoColor() {
    if (!canRedoColor()) {
        return false;
    }

    const next = redoStack.at(-1);
    const present = captureSnapshot();

    if (!applySnapshot(next)) {
        return false;
    }

    redoStack.pop();
    undoStack.push(present);

    notifyHistoryChanged();

    return true;
}

/**
 * Subscribe to history availability changes.
 */
export function subscribeToColorHistory(callback) {
    return eventBus.subscribe(
        "color-history-changed",
        callback,
    );
}
