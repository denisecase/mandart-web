// ============================================================
// tests/gesture-reorder.test.js
// ============================================================
//
// WHAT: Verify general-purpose collection reordering.
//
// REQ: Preserve object identity.
// REQ: Preserve unaffected ordering.
// REQ: Never mutate the original collection.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import { reorderItems } from "../utils/gesture-reorder.js";

test("move first entry to last", () => {
  assert.deepEqual(
    reorderItems(["A", "B", "C", "D"], 0, 3),
    ["B", "C", "D", "A"],
  );
});

test("move last entry to first", () => {
  assert.deepEqual(
    reorderItems(["A", "B", "C", "D"], 3, 0),
    ["D", "A", "B", "C"],
  );
});

test("move entry forward", () => {
  assert.deepEqual(
    reorderItems(["A", "B", "C", "D"], 1, 2),
    ["A", "C", "B", "D"],
  );
});

test("move entry backward", () => {
  assert.deepEqual(
    reorderItems(["A", "B", "C", "D"], 2, 1),
    ["A", "C", "B", "D"],
  );
});

test("same index preserves ordering", () => {
  assert.deepEqual(
    reorderItems(["A", "B", "C"], 1, 1),
    ["A", "B", "C"],
  );
});

test("single entry collection is preserved", () => {
  assert.deepEqual(
    reorderItems(["A"], 0, 0),
    ["A"],
  );
});

test("original collection remains unchanged", () => {
  const original = Object.freeze(["A", "B", "C"]);

  const result = reorderItems(original, 0, 2);

  assert.deepEqual(original, ["A", "B", "C"]);
  assert.notEqual(result, original);
});

test("reordering preserves object identity", () => {
  const first = { color: "red", locked: true };
  const second = { color: "blue", locked: false };

  const result = reorderItems([first, second], 0, 1);

  assert.equal(result[0], second);
  assert.equal(result[1], first);
});

test("invalid indices are rejected", () => {
  const items = ["A", "B", "C"];

  for (const index of [-1, 3, 0.5, NaN, Infinity]) {
    assert.throws(
      () => reorderItems(items, index, 0),
      RangeError,
    );

    assert.throws(
      () => reorderItems(items, 0, index),
      RangeError,
    );
  }
});

test("empty collection cannot be reordered", () => {
  assert.throws(
    () => reorderItems([], 0, 0),
    RangeError,
  );
});

test("non-array collection is rejected", () => {
  assert.throws(
    () => reorderItems(null, 0, 0),
    TypeError,
  );
});