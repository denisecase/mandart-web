// ============================================================
// tests/color-history.test.js
// ============================================================
//
// WHAT: Verify reversible artistic experimentation.
//
// REQ: Undo and Redo preserve mathematical geometry.
// REQ: History stores independent artistic snapshots.
// REQ: New artistic edits invalidate Redo.
// REQ: Newly loaded artwork begins an independent history.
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
    getShapeState,
} from "../state/state-shape-inputs.js";

import {
    resetPaletteLocks,
} from "../state/state-palette-locks.js";

import {
    initColorHistory,
    resetColorHistory,
    canUndoColor,
    canRedoColor,
    undoColor,
    redoColor,
} from "../state/state-color-history.js";

import {
    randomizePalette,
} from "../services/actions-palette.js";

beforeEach(() => {
    resetColorState();
    resetPaletteLocks();

    updateColorState({
        hues: [
            [1, 255, 0, 0],
            [2, 0, 255, 0],
        ],
    });

    initColorHistory();
    resetColorHistory();
});

test("new history has no Undo or Redo", () => {
    assert.equal(canUndoColor(), false);
    assert.equal(canRedoColor(), false);
});

test("randomization creates an Undo entry", () => {
    randomizePalette(() => 0.5);

    assert.equal(canUndoColor(), true);
    assert.equal(canRedoColor(), false);
});

test("Undo restores previous artistic inputs", () => {
    const original = getColorState();

    randomizePalette(() => 0.5);

    assert.equal(undoColor(), true);

    assert.deepEqual(getColorState(), original);
});

test("Redo reapplies artistic inputs", () => {
    randomizePalette(() => 0.5);

    const randomized = getColorState();

    undoColor();

    assert.equal(redoColor(), true);

    assert.deepEqual(getColorState(), randomized);
});

test("new artistic edits invalidate Redo", () => {
    randomizePalette(() => 0.5);

    undoColor();

    randomizePalette(() => 0.25);

    assert.equal(canRedoColor(), false);
});

test("unchanged state does not create history", () => {
    updateColorState(getColorState().toJSON());

    assert.equal(canUndoColor(), false);
});

test("Undo and Redo preserve mathematical geometry", () => {
    const original = getShapeState();

    randomizePalette(() => 0.5);

    undoColor();
    redoColor();

    assert.deepEqual(getShapeState(), original);
});

test("Mand color changes are reversible", () => {
    const original = getColorState();

    updateColorState({
        mand_color: [100, 200, 50],
    });

    undoColor();

    assert.deepEqual(getColorState(), original);
});

test("palette additions are reversible", () => {
    const original = getColorState();

    updateColorState({
        hues: [
            ...original.hues,
            [3, 50, 100, 150],
        ],
    });

    undoColor();

    assert.deepEqual(getColorState(), original);
});

test("palette deletions are reversible", () => {
    const original = getColorState();

    updateColorState({
        hues: original.hues.slice(0, 1),
    });

    undoColor();

    assert.deepEqual(getColorState(), original);
});

test("multiple artistic changes are reversible", () => {
    const original = getColorState();

    randomizePalette(() => 0.25);
    randomizePalette(() => 0.5);
    randomizePalette(() => 0.75);

    undoColor();
    undoColor();
    undoColor();

    assert.deepEqual(getColorState(), original);

    assert.equal(canUndoColor(), false);
    assert.equal(canRedoColor(), true);
});

test("resetting history prevents crossing artwork boundaries", () => {
    randomizePalette(() => 0.5);

    resetColorHistory();

    assert.equal(canUndoColor(), false);
    assert.equal(canRedoColor(), false);
});

test("Undo and Redo safely reject empty history", () => {
    assert.equal(undoColor(), false);
    assert.equal(redoColor(), false);
});
