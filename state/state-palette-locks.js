// ============================================================
// state/state-palette-locks.js
// ============================================================
//
// WHAT: Session-local exterior palette lock state.
//
// WHY: Preserve selected colors during artistic randomization.
//
// REQ: Locks MUST NOT modify computational color inputs.
// REQ: Locks follow palette entries during reordering.
// REQ: Newly added colors are unlocked.
// REQ: Deleted colors lose their associated locks.
// REQ: Newly loaded artwork starts with no locked colors.
// REQ: Do not access the DOM.
//
// OBS: Locks are editing metadata, not picture definition data.
// ============================================================

import { getColorState } from "./state-color-inputs.js";

let locks = [];

/**
 * Synchronize the lock array with the current palette length.
 */
function synchronizeLocks() {
    const count = getColorState().hues.length;

    locks = Array.from(
        { length: count },
        (_, index) => locks[index] ?? false,
    );
}

/**
 * Return an independent palette lock snapshot.
 *
 * @returns {boolean[]}
 */
export function getPaletteLocks() {
    synchronizeLocks();
    return [...locks];
}

/**
 * Determine whether a palette entry is locked.
 *
 * @param {number} index - Zero-based palette index.
 * @returns {boolean}
 */
export function isColorLocked(index) {
    return getPaletteLocks()[index] ?? false;
}

/**
 * Toggle an individual palette lock.
 *
 * @param {number} index - Zero-based palette index.
 * @returns {boolean} Current lock status.
 */
export function toggleColorLock(index) {
    synchronizeLocks();

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= locks.length
    ) {
        return false;
    }

    locks[index] = !locks[index];

    return locks[index];
}

/**
 * Move the lock associated with a reordered palette entry.
 */
export function moveColorLock(fromIndex, toIndex) {
    synchronizeLocks();

    if (
        !Number.isInteger(fromIndex) ||
        !Number.isInteger(toIndex) ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= locks.length ||
        toIndex >= locks.length
    ) {
        return false;
    }

    const [moved] = locks.splice(fromIndex, 1);

    locks.splice(toIndex, 0, moved);

    return true;
}

/**
 * Remove the lock associated with a deleted palette entry.
 */
export function removeColorLock(index) {
    synchronizeLocks();

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= locks.length
    ) {
        return false;
    }

    locks.splice(index, 1);

    return true;
}

/**
 * Clear all palette locks.
 */
export function resetPaletteLocks() {
    locks = [];
}

/**
 * Restore palette editing metadata.
 *
 * WHY: Support artistic Undo and Redo.
 *
 * @param {boolean[]} snapshot - Previous palette locks.
 */
export function restorePaletteLocks(snapshot) {
    locks = [...snapshot];
}
