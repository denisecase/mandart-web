// ============================================================
// tests/actions-viewport.test.js
// ============================================================
//
// WHAT: Verify mathematical navigation actions.
//
// REQ: Preserve artistic inputs and file identity.
// REQ: Preserve unrelated mathematical parameters.
// REQ: Commit related viewport parameters atomically.
// REQ: Reject invalid navigation without modifying state.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  navigateViewport,
  dragViewport,
  zoomViewport,
  panAndZoomViewport,
} from "../services/actions-viewport.js";

import {
  getState,
  resetState,
  updateState,
} from "../state/state-all.js";

import {
  getShapeState,
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

import {
  rasterPointToMath,
} from "../utils/gesture-viewport.js";

const TOLERANCE = 1e-12;

function assertNear(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < TOLERANCE,
    `Expected ${expected}, received ${actual}`,
  );
}

beforeEach(() => {
  resetState();

  updateState({
    shape: {
      image_width: 1000,
      image_height: 800,
      x_center: -0.75,
      y_center: 0,
      scale: 1000,
      theta: 0,
      iterations_max: 1000,
      mand_power_real: 2,
    },

    color: {
      hues: [
        [1, 255, 0, 0],
        [2, 0, 0, 255],
      ],
    },

    file: {
      currentFilename: "TestArtwork",
      source: "catalog",
    },
  });
});

test("navigate right", () => {
  assert.equal(navigateViewport("right"), true);

  assertNear(getShapeState().x_center, -0.65);
  assertNear(getShapeState().y_center, 0);
});

test("navigate up", () => {
  assert.equal(navigateViewport("up"), true);

  assertNear(getShapeState().x_center, -0.75);
  assertNear(getShapeState().y_center, 0.08);
});

test("support configurable movement increments", () => {
  assert.equal(navigateViewport("right", 0.01), true);

  assertNear(getShapeState().x_center, -0.74);
});

test("drag artwork right", () => {
  assert.equal(
    dragViewport({ x: 100, y: 0 }),
    true,
  );

  assertNear(getShapeState().x_center, -0.85);
});

test("centered zoom preserves mathematical center", () => {
  const original = getShapeState();

  assert.equal(zoomViewport(2), true);

  const zoomed = getShapeState();

  assert.equal(zoomed.scale, 2000);
  assert.equal(zoomed.x_center, original.x_center);
  assert.equal(zoomed.y_center, original.y_center);
});

test("inverse centered zoom restores magnification", () => {
  const original = getShapeState();

  zoomViewport(2);
  zoomViewport(0.5);

  assert.deepEqual(getShapeState(), original);
});

test("anchored zoom preserves mathematical point", () => {
  const anchor = { x: 750, y: 200 };

  const original = rasterPointToMath(
    getShapeState(),
    anchor,
  );

  assert.equal(zoomViewport(2, anchor), true);

  const current = rasterPointToMath(
    getShapeState(),
    anchor,
  );

  assertNear(current.x, original.x);
  assertNear(current.y, original.y);
});

test("combined pan and zoom preserve moving anchor", () => {
  const start = { x: 700, y: 200 };
  const end = { x: 800, y: 300 };

  const original = rasterPointToMath(
    getShapeState(),
    start,
  );

  assert.equal(
    panAndZoomViewport(2, start, end),
    true,
  );

  const current = rasterPointToMath(
    getShapeState(),
    end,
  );

  assertNear(current.x, original.x);
  assertNear(current.y, original.y);
});

test("navigation preserves artistic inputs and file identity", () => {
  const original = getState();

  navigateViewport("right");
  dragViewport({ x: 30, y: 50 });
  zoomViewport(2);

  assert.deepEqual(getState().color, original.color);
  assert.deepEqual(getState().file, original.file);
});

test("navigation preserves unrelated mathematical parameters", () => {
  const original = getShapeState();

  navigateViewport("right");
  zoomViewport(2);

  const current = getShapeState();

  for (const key of Object.keys(original)) {
    if (!["x_center", "y_center", "scale"].includes(key)) {
      assert.equal(current[key], original[key]);
    }
  }
});

test("combined navigation emits one shape notification", () => {
  let notifications = 0;

  const unsubscribe = subscribeToShapeState(() => {
    notifications++;
  });

  try {
    panAndZoomViewport(
      2,
      { x: 700, y: 200 },
      { x: 800, y: 300 },
    );

    assert.equal(notifications, 1);
  } finally {
    unsubscribe();
  }
});

test("unchanged navigation emits no notification", () => {
  let notifications = 0;

  const unsubscribe = subscribeToShapeState(() => {
    notifications++;
  });

  try {
    assert.equal(zoomViewport(1), true);

    assert.equal(
      dragViewport({ x: 0, y: 0 }),
      true,
    );

    assert.equal(notifications, 0);
  } finally {
    unsubscribe();
  }
});

test("invalid navigation preserves committed shape", () => {
  const original = getShapeState();

  assert.equal(navigateViewport("unknown"), false);
  assert.equal(navigateViewport("right", -1), false);
  assert.equal(zoomViewport(0), false);
  assert.equal(zoomViewport(Infinity), false);
  assert.equal(zoomViewport(Number.MAX_VALUE), false);

  assert.equal(
    dragViewport({ x: Infinity, y: 0 }),
    false,
  );

  assert.deepEqual(getShapeState(), original);
});