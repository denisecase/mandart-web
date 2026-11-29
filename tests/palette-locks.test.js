// ============================================================
// tests/palette-locks.test.js
// ============================================================
//
// WHAT: Verify individual artistic palette locks.
//
// REQ: Preserve locked colors during randomization.
// REQ: Preserve lock associations during palette changes.
// REQ: Prevent editing metadata from changing geometry.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
    getColorState,
    updateColorState,
    resetColorState,
} from "../state/state-color-inputs.js";

import {
    getPaletteLocks,
    isColorLocked,
    toggleColorLock,
    moveColorLock,
    removeColorLock,
    resetPaletteLocks,
} from "../state/state-palette-locks.js";

import {
    randomizePalette,
} from "../services/palette-actions.js";

beforeEach(() => {
    resetColorState();
    resetPaletteLocks();

    updateColorState({
        hues: [
            [1, 255, 0, 0],
            [2, 0, 255, 0],
            [3, 0, 0, 255],
        ],
    });
});

test("palette entries are initially unlocked", () => {
    assert.deepEqual(
        getPaletteLocks(),
        [false, false, false],
    );
});

test("individual locks can be toggled", () => {
    toggleColorLock(1);

    assert.equal(isColorLocked(1), true);

    toggleColorLock(1);

    assert.equal(isColorLocked(1), false);
});

test("locked colors survive randomization", () => {
    toggleColorLock(1);

    randomizePalette(() => 0.5);

    assert.deepEqual(getColorState().hues, [
        [1, 128, 128, 128],
        [2, 0, 255, 0],
        [3, 128, 128, 128],
    ]);
});

test("all locked colors prevent palette changes", () => {
    const original = getColorState();

    toggleColorLock(0);
    toggleColorLock(1);
    toggleColorLock(2);

    randomizePalette(() => 0.5);

    assert.deepEqual(getColorState(), original);
});

test("palette lock snapshots are independent", () => {
    const snapshot = getPaletteLocks();

    snapshot[0] = true;

    assert.equal(isColorLocked(0), false);
});

test("locks follow reordered palette entries", () => {
    toggleColorLock(0);

    moveColorLock(0, 2);

    assert.deepEqual(
        getPaletteLocks(),
        [false, false, true],
    );
});

test("deleting an earlier color preserves later locks", () => {
    toggleColorLock(2);

    removeColorLock(0);

    const color = getColorState();

    color.hues.splice(0, 1);

    updateColorState({ hues: color.hues });

    assert.deepEqual(
        getPaletteLocks(),
        [false, true],
    );
});

test("new palette entries are unlocked", () => {
    toggleColorLock(0);

    updateColorState({
        hues: [
            ...getColorState().hues,
            [4, 100, 100, 100],
        ],
    });

    assert.deepEqual(
        getPaletteLocks(),
        [true, false, false, false],
    );
});

test("resetPaletteLocks clears all locks", () => {
    toggleColorLock(0);
    toggleColorLock(2);

    resetPaletteLocks();

    assert.deepEqual(
        getPaletteLocks(),
        [false, false, false],
    );
});
