// ============================================================
// tests/gesture-viewport.test.js
// ============================================================
//
// WHAT: Verify mathematical viewport navigation.
//
// REQ: Preserve historical engine coordinate conventions.
// REQ: Preserve mathematical zoom anchors.
// REQ: Preserve unrelated mathematical parameters.
// REQ: Support rectangular and rotated viewports.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  rasterDeltaToMath,
  rasterPointToMath,
  moveViewport,
  panViewport,
  nudgeViewport,
  transformViewport,
} from "../utils/gesture-viewport.js";

const TOLERANCE = 1e-12;

function makeShape(overrides = {}) {
  return {
    image_width: 1000,
    image_height: 800,
    x_center: -0.75,
    y_center: 0,
    scale: 1000,
    theta: 0,
    iterations_max: 1000,
    mand_power_real: 2,
    ...overrides,
  };
}

function assertNear(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < TOLERANCE,
    `Expected ${expected}, received ${actual}`,
  );
}

function assertSamePoint(actual, expected) {
  assertNear(actual.x, expected.x);
  assertNear(actual.y, expected.y);
}

// === ENGINE COORDINATE CONVENTIONS ===

test("positive raster X maps to positive mathematical X", () => {
  const result = rasterDeltaToMath(
    makeShape(),
    { x: 100, y: 0 },
  );

  assertNear(result.x, 0.1);
  assertNear(result.y, 0);
});

test("positive raster Y maps to negative mathematical Y", () => {
  const result = rasterDeltaToMath(
    makeShape(),
    { x: 0, y: 100 },
  );

  assertNear(result.x, 0);
  assertNear(result.y, -0.1);
});

test("even image dimensions preserve engine center sample", () => {
  const result = rasterPointToMath(
    makeShape(),
    { x: 500, y: 399 },
  );

  assertSamePoint(result, { x: -0.75, y: 0 });
});

test("odd image dimensions preserve engine center sample", () => {
  const result = rasterPointToMath(
    makeShape({
      image_width: 1001,
      image_height: 801,
    }),
    { x: 500, y: 400 },
  );

  assertSamePoint(result, { x: -0.75, y: 0 });
});

test("rotation preserves historical engine pi approximation", () => {
  const result = rasterDeltaToMath(
    makeShape({ theta: 90 }),
    { x: 1000, y: 0 },
  );

  assertNear(result.x, 0.0000013267948966775328);
  assertNear(result.y, -0.9999999999991198);
});

// === DIRECTIONAL NAVIGATION ===

test("move viewport right", () => {
  const result = nudgeViewport(makeShape(), "right");

  assertNear(result.x_center, -0.65);
  assertNear(result.y_center, 0);
});

test("move viewport left", () => {
  const result = nudgeViewport(makeShape(), "left");

  assertNear(result.x_center, -0.85);
  assertNear(result.y_center, 0);
});

test("move viewport up", () => {
  const result = nudgeViewport(makeShape(), "up");

  assertNear(result.x_center, -0.75);
  assertNear(result.y_center, 0.08);
});

test("move viewport down", () => {
  const result = nudgeViewport(makeShape(), "down");

  assertNear(result.x_center, -0.75);
  assertNear(result.y_center, -0.08);
});

test("movement decreases with increasing magnification", () => {
  const result = nudgeViewport(
    makeShape({ scale: 10000 }),
    "right",
  );

  assertNear(result.x_center, -0.74);
});

test("directional navigation respects rotation", () => {
  const result = nudgeViewport(
    makeShape({ theta: 90 }),
    "right",
  );

  assertNear(result.x_center, -0.7499998673205103);
  assertNear(result.y_center, -0.099999999999912);
});

// === DIRECT PANNING ===

test("dragging artwork right moves viewport left", () => {
  const result = panViewport(
    makeShape(),
    { x: 100, y: 0 },
  );

  assertNear(result.x_center, -0.85);
  assertNear(result.y_center, 0);
});

test("dragging artwork down moves viewport up", () => {
  const result = panViewport(
    makeShape(),
    { x: 0, y: 100 },
  );

  assertNear(result.x_center, -0.75);
  assertNear(result.y_center, 0.1);
});

test("opposite pan displacements restore center", () => {
  const shape = makeShape({ theta: 37 });

  const moved = {
    ...shape,
    ...panViewport(shape, { x: 150, y: -50 }),
  };

  const restored = panViewport(
    moved,
    { x: -150, y: 50 },
  );

  assertNear(restored.x_center, shape.x_center);
  assertNear(restored.y_center, shape.y_center);
});

// === ZOOM AND COMBINED GESTURES ===

test("zoom at engine center preserves mathematical center", () => {
  const result = transformViewport(
    makeShape(),
    2,
    { x: 500, y: 399 },
  );

  assert.equal(result.scale, 2000);
  assert.equal(result.x_center, -0.75);
  assert.equal(result.y_center, 0);
});

test("anchored zoom preserves mathematical point", () => {
  const shape = makeShape();
  const anchor = { x: 750, y: 200 };

  const before = rasterPointToMath(shape, anchor);

  const zoomed = {
    ...shape,
    ...transformViewport(shape, 2, anchor),
  };

  assertSamePoint(
    rasterPointToMath(zoomed, anchor),
    before,
  );
});

test("anchored zoom supports rotated artwork", () => {
  const shape = makeShape({ theta: 37 });
  const anchor = { x: 750, y: 200 };

  const before = rasterPointToMath(shape, anchor);

  const zoomed = {
    ...shape,
    ...transformViewport(shape, 3, anchor),
  };

  assertSamePoint(
    rasterPointToMath(zoomed, anchor),
    before,
  );
});

test("combined pan and zoom preserve moving anchor", () => {
  const shape = makeShape({ theta: 37 });

  const start = { x: 700, y: 200 };
  const end = { x: 800, y: 300 };

  const before = rasterPointToMath(shape, start);

  const transformed = {
    ...shape,
    ...transformViewport(shape, 2, start, end),
  };

  assertSamePoint(
    rasterPointToMath(transformed, end),
    before,
  );
});

test("zoom followed by inverse zoom restores viewport", () => {
  const shape = makeShape({ theta: 37 });
  const anchor = { x: 750, y: 200 };

  const zoomed = {
    ...shape,
    ...transformViewport(shape, 2, anchor),
  };

  const restored = transformViewport(
    zoomed,
    0.5,
    anchor,
  );

  assertNear(restored.x_center, shape.x_center);
  assertNear(restored.y_center, shape.y_center);
  assertNear(restored.scale, shape.scale);
});

test("moving anchor without zoom is equivalent to pan", () => {
  const shape = makeShape({ theta: 37 });

  const transformed = transformViewport(
    shape,
    1,
    { x: 200, y: 300 },
    { x: 300, y: 350 },
  );

  const panned = panViewport(
    shape,
    { x: 100, y: 50 },
  );

  assertNear(transformed.x_center, panned.x_center);
  assertNear(transformed.y_center, panned.y_center);
});

// === STATE PRESERVATION AND VALIDATION ===

test("navigation does not mutate supplied shape", () => {
  const shape = Object.freeze(makeShape());

  moveViewport(shape, { x: 100, y: 50 });
  nudgeViewport(shape, "right");
  transformViewport(shape, 2, { x: 500, y: 399 });

  assert.deepEqual(shape, makeShape());
});

test("pan returns only center updates", () => {
  const updates = panViewport(
    makeShape(),
    { x: 100, y: 50 },
  );

  assert.deepEqual(
    Object.keys(updates).sort(),
    ["x_center", "y_center"],
  );
});

test("zoom returns only viewport updates", () => {
  const updates = transformViewport(
    makeShape(),
    2,
    { x: 500, y: 399 },
  );

  assert.deepEqual(
    Object.keys(updates).sort(),
    ["scale", "x_center", "y_center"],
  );
});

test("reject invalid magnification", () => {
  assert.throws(
    () => nudgeViewport(makeShape({ scale: 0 }), "right"),
    RangeError,
  );
});

test("reject invalid direction", () => {
  assert.throws(
    () => nudgeViewport(makeShape(), "unknown"),
    RangeError,
  );
});

test("reject invalid movement fraction", () => {
  assert.throws(
    () => nudgeViewport(makeShape(), "right", -1),
    RangeError,
  );
});

test("reject invalid zoom factors", () => {
  for (const factor of [0, -1, NaN, Infinity]) {
    assert.throws(
      () => transformViewport(
        makeShape(),
        factor,
        { x: 500, y: 399 },
      ),
      RangeError,
    );
  }
});

test("reject magnification overflow", () => {
  assert.throws(
    () => transformViewport(
      makeShape({ scale: Number.MAX_VALUE }),
      2,
      { x: 500, y: 399 },
    ),
    RangeError,
  );
});