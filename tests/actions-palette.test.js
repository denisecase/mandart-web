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

import {
  reorderPalette,
  duplicatePaletteColor,
} from "../services/actions-palette.js";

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

// === PALETTE DUPLICATION ===

test("duplicate color immediately below original", () => {
  assert.equal(duplicatePaletteColor(0), true);

  assert.deepEqual(getColorState().hues, [
    [1, 255, 0, 0],
    [2, 255, 0, 0],
    [3, 0, 255, 0],
    [4, 0, 0, 255],
  ]);

  assert.equal(getColorState().n_colors, 4);
});

test("duplicate middle color preserves remaining ordering", () => {
  assert.equal(duplicatePaletteColor(1), true);

  assert.deepEqual(getColorState().hues, [
    [1, 255, 0, 0],
    [2, 0, 255, 0],
    [3, 0, 255, 0],
    [4, 0, 0, 255],
  ]);
});

test("duplicate last color appends to palette", () => {
  assert.equal(duplicatePaletteColor(2), true);

  assert.deepEqual(getColorState().hues, [
    [1, 255, 0, 0],
    [2, 0, 255, 0],
    [3, 0, 0, 255],
    [4, 0, 0, 255],
  ]);
});

test("duplicate of locked color starts unlocked", () => {
  assert.equal(duplicatePaletteColor(0), true);

  assert.deepEqual(
    getPaletteLocks(),
    [true, false, false, false],
  );
});

test("duplication preserves locks of subsequent colors", () => {
  toggleColorLock(2);

  assert.equal(duplicatePaletteColor(0), true);

  assert.deepEqual(
    getPaletteLocks(),
    [true, false, false, true],
  );
});

test("duplication preserves geometry and file identity", () => {
  const original = getState();

  duplicatePaletteColor(0);

  assert.deepEqual(getState().shape, original.shape);
  assert.deepEqual(getState().file, original.file);
});

test("duplication preserves unrelated color parameters", () => {
  const original = getColorState();

  duplicatePaletteColor(0);

  const current = getColorState();

  for (const key of [
    "n_blocks",
    "spacing_color_far",
    "spacing_color_near",
    "y_y_input",
    "mand_color",
  ]) {
    assert.deepEqual(current[key], original[key]);
  }
});

test("invalid duplication indices preserve state", () => {
  const original = getColorState();
  const locks = getPaletteLocks();

  for (const index of [-1, 3, 0.5, NaN, Infinity]) {
    assert.equal(duplicatePaletteColor(index), false);
  }

  assert.deepEqual(getColorState(), original);
  assert.deepEqual(getPaletteLocks(), locks);
  assert.equal(canUndoColor(), false);
});

test("duplication emits one color-state notification", () => {
  let notifications = 0;

  const unsubscribe = subscribeToColorState(() => {
    notifications++;
  });

  try {
    duplicatePaletteColor(0);

    assert.equal(notifications, 1);
  } finally {
    unsubscribe();
  }
});

test("duplication supports Undo and Redo", () => {
  const original = getColorState();
  const originalLocks = getPaletteLocks();

  assert.equal(duplicatePaletteColor(0), true);

  const duplicated = getColorState();
  const duplicatedLocks = getPaletteLocks();

  assert.equal(undoColor(), true);

  assert.deepEqual(getColorState(), original);
  assert.deepEqual(getPaletteLocks(), originalLocks);
  assert.equal(canUndoColor(), false);

  assert.equal(redoColor(), true);

  assert.deepEqual(getColorState(), duplicated);
  assert.deepEqual(getPaletteLocks(), duplicatedLocks);
});

test("duplicated color can be edited independently", () => {
  duplicatePaletteColor(0);

  const hues = getColorState().hues;

  hues[1] = [2, 12, 34, 56];

  updateColorState({ hues });

  assert.deepEqual(getColorState().hues[0], [
    1, 255, 0, 0,
  ]);

  assert.deepEqual(getColorState().hues[1], [
    2, 12, 34, 56,
  ]);
});

test("duplicated color can be reordered independently", () => {
  duplicatePaletteColor(0);

  assert.equal(reorderPalette(1, 3), true);

  assert.deepEqual(getColorState().hues, [
    [1, 255, 0, 0],
    [2, 0, 255, 0],
    [3, 0, 0, 255],
    [4, 255, 0, 0],
  ]);

  assert.deepEqual(
    getPaletteLocks(),
    [true, false, false, false],
  );
});