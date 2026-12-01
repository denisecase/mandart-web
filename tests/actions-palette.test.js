// ============================================================
// tests/actions-palette.test.js
// ============================================================
//
// WHAT: Verify atomic palette reordering.
//
// REQ: Preserve exact colors and associated locks.
// REQ: Preserve mathematical geometry and file identity.
// REQ: Support artistic Undo and Redo.
// REQ: Avoid unnecessary color-state notifications.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { reorderPalette } from "../services/actions-palette.js";

import {
  getState,
  resetState,
  updateState,
} from "../state/state-all.js";

import {
  getColorState,
  updateColorState,
  subscribeToColorState,
} from "../state/state-color-inputs.js";

import {
  getPaletteLocks,
  resetPaletteLocks,
  toggleColorLock,
} from "../state/state-palette-locks.js";

import {
  initColorHistory,
  resetColorHistory,
  canUndoColor,
  undoColor,
  redoColor,
} from "../state/state-color-history.js";

beforeEach(() => {
  resetState();
  resetPaletteLocks();

  updateState({
    color: {
      n_blocks: 60,
      spacing_color_far: 5,
      spacing_color_near: 15,
      y_y_input: 0.35,
      mand_color: [12, 34, 56],

      hues: [
        [1, 255, 0, 0],
        [2, 0, 255, 0],
        [3, 0, 0, 255],
      ],
    },

    file: {
      currentFilename: "TestArtwork",
      source: "catalog",
    },
  });

  toggleColorLock(0);

  initColorHistory();
  resetColorHistory();
});

test("move first color to last and preserve lock", () => {
  assert.equal(reorderPalette(0, 2), true);

  assert.deepEqual(getColorState().hues, [
    [1, 0, 255, 0],
    [2, 0, 0, 255],
    [3, 255, 0, 0],
  ]);

  assert.deepEqual(
    getPaletteLocks(),
    [false, false, true],
  );
});

test("move last color to first", () => {
  assert.equal(reorderPalette(2, 0), true);

  assert.deepEqual(getColorState().hues, [
    [1, 0, 0, 255],
    [2, 255, 0, 0],
    [3, 0, 255, 0],
  ]);

  assert.deepEqual(
    getPaletteLocks(),
    [false, true, false],
  );
});

test("preserve unrelated artistic parameters", () => {
  const original = getColorState();

  reorderPalette(0, 2);

  const current = getColorState();

  for (const key of [
    "n_blocks",
    "spacing_color_far",
    "spacing_color_near",
    "y_y_input",
    "mand_color",
    "n_colors",
  ]) {
    assert.deepEqual(current[key], original[key]);
  }
});

test("preserve mathematical geometry and file identity", () => {
  const original = getState();

  reorderPalette(0, 2);

  assert.deepEqual(getState().shape, original.shape);
  assert.deepEqual(getState().file, original.file);
});

test("same index creates no history entry", () => {
  const original = getColorState();

  assert.equal(reorderPalette(1, 1), true);
  assert.deepEqual(getColorState(), original);
  assert.equal(canUndoColor(), false);
});

test("invalid indices preserve colors and locks", () => {
  const original = getColorState();
  const locks = getPaletteLocks();

  for (const index of [-1, 3, 0.5, NaN, Infinity]) {
    assert.equal(reorderPalette(index, 0), false);
    assert.equal(reorderPalette(0, index), false);
  }

  assert.deepEqual(getColorState(), original);
  assert.deepEqual(getPaletteLocks(), locks);
  assert.equal(canUndoColor(), false);
});

test("empty palette cannot be reordered", () => {
  updateColorState({ hues: [] });
  resetColorHistory();

  assert.equal(reorderPalette(0, 0), false);
  assert.equal(canUndoColor(), false);
});

test("reorder emits exactly one color notification", () => {
  let notifications = 0;

  const unsubscribe = subscribeToColorState(() => {
    notifications++;
  });

  try {
    reorderPalette(0, 2);
    assert.equal(notifications, 1);
  } finally {
    unsubscribe();
  }
});

test("reorder creates exactly one Undo transaction", () => {
  const original = getColorState();
  const originalLocks = getPaletteLocks();

  reorderPalette(0, 2);

  const reordered = getColorState();
  const reorderedLocks = getPaletteLocks();

  assert.equal(undoColor(), true);
  assert.deepEqual(getColorState(), original);
  assert.deepEqual(getPaletteLocks(), originalLocks);

  assert.equal(canUndoColor(), false);

  assert.equal(redoColor(), true);
  assert.deepEqual(getColorState(), reordered);
  assert.deepEqual(getPaletteLocks(), reorderedLocks);
});

test("identical colors with different locks remain undoable", () => {
  updateColorState({
    hues: [
      [1, 255, 0, 0],
      [2, 255, 0, 0],
      [3, 0, 0, 255],
    ],
  });

  resetColorHistory();

  const original = getColorState();

  let notifications = 0;

  const unsubscribe = subscribeToColorState(() => {
    notifications++;
  });

  try {
    assert.equal(reorderPalette(0, 1), true);

    assert.deepEqual(getColorState(), original);

    assert.deepEqual(
      getPaletteLocks(),
      [false, true, false],
    );

    assert.equal(notifications, 0);
    assert.equal(canUndoColor(), true);

    assert.equal(undoColor(), true);

    assert.deepEqual(
      getPaletteLocks(),
      [true, false, false],
    );

    assert.equal(redoColor(), true);

    assert.deepEqual(
      getPaletteLocks(),
      [false, true, false],
    );

    assert.equal(notifications, 0);
  } finally {
    unsubscribe();
  }
});