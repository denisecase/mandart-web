// ============================================================
// tests/state-shape-inputs.test.js
// ============================================================
// WHAT: Verify MandArt shape inputs and shape state management.
//
// WHY: Shape inputs determine the mathematical geometry
//      and identify cached fractional iteration grids.
//
// REQ: Preserve all shape parameters and their precision.
// REQ: Preserve existing values during partial updates.
// REQ: Protect internal state from accidental mutation.
// REQ: Notify subscribers when shape state changes.
// REQ: Restore model defaults when resetting state.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import ShapeInputs from "../models/ShapeInputs.js";
import { eventBus } from "../utils/event-bus.js";

import {
  getShapeState,
  updateShapeState,
  resetShapeState,
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

// === Test Fixtures ===

const DEFAULT_SHAPE = Object.freeze({
  image_width: 500,
  image_height: 500,
  iterations_max: 1000,
  scale: 1,
  x_center: 0,
  y_center: 0,
  theta: 0,
  r_sq_limit: 4,
  mand_power_real: 2,
  d_f_iter_min: 0.1,
});

const CUSTOM_SHAPE = Object.freeze({
  image_width: 800,
  image_height: 600,
  iterations_max: 2000,
  scale: 12345.6789,
  x_center: -0.743643887037151,
  y_center: 0.13182590420533,
  theta: -45,
  r_sq_limit: 9,
  mand_power_real: 3,
  d_f_iter_min: 0.05,
});

// WHY: The module maintains shared state.
// REQ: Each test begins with a known baseline.
beforeEach(() => {
  resetShapeState();
});

// === ShapeInputs Model ===

test("ShapeInputs provides the expected defaults", () => {
  const shape = new ShapeInputs();

  assert.deepEqual(shape.toJSON(), DEFAULT_SHAPE);
});

test("ShapeInputs preserves all supplied parameters", () => {
  const shape = new ShapeInputs(CUSTOM_SHAPE);

  assert.deepEqual(shape.toJSON(), CUSTOM_SHAPE);
});

test("ShapeInputs preserves defaults for omitted parameters", () => {
  const shape = new ShapeInputs({
    image_width: 800,
    mand_power_real: 3,
  });

  assert.deepEqual(shape.toJSON(), {
    ...DEFAULT_SHAPE,
    image_width: 800,
    mand_power_real: 3,
  });
});

test("ShapeInputs preserves valid zero values", () => {
  const shape = new ShapeInputs({
    x_center: 0,
    y_center: 0,
    theta: 0,
    d_f_iter_min: 0,
  });

  assert.equal(shape.x_center, 0);
  assert.equal(shape.y_center, 0);
  assert.equal(shape.theta, 0);
  assert.equal(shape.d_f_iter_min, 0);
});

test("ShapeInputs preserves negative rotation angles", () => {
  const shape = new ShapeInputs({ theta: -45 });

  assert.equal(shape.theta, -45);
});

test("ShapeInputs preserves deep magnification precision", () => {
  const shape = new ShapeInputs({
    scale: 1_000_000_000,
    x_center: -0.500000001,
    y_center: 0.000000001,
  });

  assert.equal(shape.scale, 1_000_000_000);
  assert.equal(shape.x_center, -0.500000001);
  assert.equal(shape.y_center, 0.000000001);
});

test("ShapeInputs preserves different Mandelbrot powers", () => {
  for (const power of [2, 3, 4, 5]) {
    const shape = new ShapeInputs({
      mand_power_real: power,
    });

    assert.equal(shape.mand_power_real, power);
  }
});

test("ShapeInputs supports rectangular image dimensions", () => {
  const shape = new ShapeInputs({
    image_width: 800,
    image_height: 600,
  });

  assert.equal(shape.image_width, 800);
  assert.equal(shape.image_height, 600);
});

test("ShapeInputs toJSON returns an independent object", () => {
  const shape = new ShapeInputs();
  const json = shape.toJSON();

  json.scale = 100;

  assert.equal(shape.scale, 1);
});

test("ShapeInputs supports JSON serialization", () => {
  const shape = new ShapeInputs(CUSTOM_SHAPE);

  const serialized = JSON.stringify(shape);
  const restored = JSON.parse(serialized);

  assert.deepEqual(restored, CUSTOM_SHAPE);
});

// === Shape State Access ===

test("getShapeState returns the expected defaults", () => {
  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("getShapeState returns a ShapeInputs instance", () => {
  assert.ok(getShapeState() instanceof ShapeInputs);
});

test("getShapeState returns independent instances", () => {
  const first = getShapeState();
  const second = getShapeState();

  assert.notEqual(first, second);
  assert.deepEqual(first, second);
});

test("modifying returned shape state does not modify internal state", () => {
  const shape = getShapeState();

  shape.scale = 100;
  shape.theta = 90;
  shape.x_center = -1;

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

// === Shape State Updates ===

test("updateShapeState reports successful updates", () => {
  assert.equal(updateShapeState({ scale: 10 }), true);
});

test("updateShapeState applies partial updates", () => {
  updateShapeState({
    scale: 10,
    theta: 45,
  });

  assert.deepEqual(getShapeState().toJSON(), {
    ...DEFAULT_SHAPE,
    scale: 10,
    theta: 45,
  });
});

test("updateShapeState preserves previously updated parameters", () => {
  updateShapeState({ scale: 100 });
  updateShapeState({ theta: 45 });
  updateShapeState({ mand_power_real: 3 });

  assert.deepEqual(getShapeState().toJSON(), {
    ...DEFAULT_SHAPE,
    scale: 100,
    theta: 45,
    mand_power_real: 3,
  });
});

test("updateShapeState supports complete shape definitions", () => {
  updateShapeState(CUSTOM_SHAPE);

  assert.deepEqual(getShapeState().toJSON(), CUSTOM_SHAPE);
});

test("updateShapeState does not modify the supplied object", () => {
  const updates = {
    scale: 10,
    theta: -45,
  };

  const original = { ...updates };

  updateShapeState(updates);

  assert.deepEqual(updates, original);
});

test("modifying an update object does not modify internal state", () => {
  const updates = { scale: 10 };

  updateShapeState(updates);

  updates.scale = 100;

  assert.equal(getShapeState().scale, 10);
});

test("updateShapeState preserves small coordinate changes", () => {
  updateShapeState({
    scale: 1_000_000_000,
    x_center: -0.5,
  });

  updateShapeState({
    x_center: -0.500000001,
  });

  assert.equal(getShapeState().x_center, -0.500000001);
  assert.equal(getShapeState().scale, 1_000_000_000);
});

test("updateShapeState does not change previous snapshots", () => {
  const previous = getShapeState();

  updateShapeState({ scale: 100 });

  assert.equal(previous.scale, 1);
  assert.equal(getShapeState().scale, 100);
});

test("updateShapeState rejects nonobject updates", (t) => {
  t.mock.method(console, "error", () => {});

  for (const value of [null, undefined, 42, "shape", true]) {
    assert.equal(updateShapeState(value), false);
  }

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

// === Shape State Notifications ===

test("shape state updates notify subscribers", (t) => {
  const received = [];

  const unsubscribe = subscribeToShapeState((shape) => {
    received.push(shape);
  });

  t.after(unsubscribe);

  updateShapeState({ scale: 10 });

  assert.equal(received.length, 1);
  assert.equal(received[0].scale, 10);
});

test("shape state notifications contain updated state", (t) => {
  let received;

  const unsubscribe = subscribeToShapeState((shape) => {
    received = shape;
  });

  t.after(unsubscribe);

  updateShapeState(CUSTOM_SHAPE);

  assert.ok(received instanceof ShapeInputs);
  assert.deepEqual(received.toJSON(), CUSTOM_SHAPE);
});

test("modifying notification data does not modify internal state", (t) => {
  const unsubscribe = subscribeToShapeState((shape) => {
    shape.scale = 999;
  });

  t.after(unsubscribe);

  updateShapeState({ scale: 10 });

  assert.equal(getShapeState().scale, 10);
});

test("shape state subscriptions can be removed", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  updateShapeState({ scale: 10 });

  unsubscribe();

  updateShapeState({ scale: 20 });

  assert.equal(calls, 1);
});

test("shape state updates notify multiple subscribers", (t) => {
  let firstCalls = 0;
  let secondCalls = 0;

  const unsubscribeFirst = subscribeToShapeState(() => firstCalls++);

  const unsubscribeSecond = subscribeToShapeState(() => secondCalls++);

  t.after(unsubscribeFirst);
  t.after(unsubscribeSecond);

  updateShapeState({ scale: 10 });

  assert.equal(firstCalls, 1);
  assert.equal(secondCalls, 1);
});

test("invalid shape updates do not notify subscribers", (t) => {
  t.mock.method(console, "error", () => {});

  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  updateShapeState(null);

  assert.equal(calls, 0);
});

test("shape updates do not emit color state notifications", (t) => {
  let colorChanges = 0;

  const unsubscribe = eventBus.subscribe(
    "color-state-changed",
    () => colorChanges++,
  );

  t.after(unsubscribe);

  updateShapeState({ scale: 10 });

  assert.equal(colorChanges, 0);
});

// === Shape State Reset ===

test("resetShapeState restores all model defaults", () => {
  updateShapeState(CUSTOM_SHAPE);

  resetShapeState();

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("resetShapeState notifies subscribers", (t) => {
  updateShapeState(CUSTOM_SHAPE);

  let received;

  const unsubscribe = subscribeToShapeState((shape) => {
    received = shape;
  });

  t.after(unsubscribe);

  resetShapeState();

  assert.deepEqual(received.toJSON(), DEFAULT_SHAPE);
});

test("shape state can be updated after a reset", () => {
  updateShapeState(CUSTOM_SHAPE);

  resetShapeState();

  updateShapeState({ scale: 10 });

  assert.deepEqual(getShapeState().toJSON(), {
    ...DEFAULT_SHAPE,
    scale: 10,
  });
});

// === Shape State Regression Tests ===

test("unchanged shape updates do not notify subscribers", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  assert.equal(updateShapeState({ scale: 1 }), true);
  assert.equal(calls, 0);
});

test("empty shape updates do not notify subscribers", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  assert.equal(updateShapeState({}), true);
  assert.equal(calls, 0);
});

test("identical complete shape updates do not notify subscribers", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  assert.equal(updateShapeState(DEFAULT_SHAPE), true);
  assert.equal(calls, 0);
});

test("resetting default shape state does not notify subscribers", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  resetShapeState();

  assert.equal(calls, 0);
});

test("small coordinate changes notify subscribers", (t) => {
  updateShapeState({ x_center: -0.5 });

  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  updateShapeState({ x_center: -0.500000001 });

  assert.equal(calls, 1);
});

test("signed zero changes notify subscribers", (t) => {
  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  updateShapeState({ x_center: -0 });

  assert.ok(Object.is(getShapeState().x_center, -0));
  assert.equal(calls, 1);
});

test("shape state rejects array updates", (t) => {
  t.mock.method(console, "error", () => {});

  assert.equal(updateShapeState([]), false);
  assert.equal(updateShapeState([1, 2]), false);

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("shape state rejects unknown parameters", (t) => {
  t.mock.method(console, "error", () => {});

  assert.equal(updateShapeState({ scael: 10 }), false);

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("shape state rejects nonnumeric parameter values", (t) => {
  t.mock.method(console, "error", () => {});

  for (const value of [
    null,
    undefined,
    "10",
    true,
    {},
    [],
    NaN,
    Infinity,
    -Infinity,
  ]) {
    assert.equal(updateShapeState({ scale: value }), false);
  }

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("shape state rejects invalid image dimensions", (t) => {
  t.mock.method(console, "error", () => {});

  for (const key of ["image_width", "image_height"]) {
    for (const value of [0, -1, 1.5, 4_294_967_296]) {
      assert.equal(updateShapeState({ [key]: value }), false);
    }
  }

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("shape state rejects invalid mathematical parameters", (t) => {
  t.mock.method(console, "error", () => {});

  const invalidUpdates = [
    { scale: 0 },
    { scale: -1 },
    { iterations_max: 0 },
    { iterations_max: -1 },
    { r_sq_limit: 1 },
    { r_sq_limit: 0 },
    { r_sq_limit: -1 },
    { d_f_iter_min: -0.1 },
    { mand_power_real: 2.5 },
    { mand_power_real: 2_147_483_648 },
    { mand_power_real: -2_147_483_649 },
  ];

  for (const update of invalidUpdates) {
    assert.equal(updateShapeState(update), false);
  }

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
});

test("invalid partial updates are rejected atomically", (t) => {
  t.mock.method(console, "error", () => {});

  let calls = 0;

  const unsubscribe = subscribeToShapeState(() => calls++);

  t.after(unsubscribe);

  assert.equal(
    updateShapeState({
      scale: 100,
      image_width: -1,
      theta: 45,
    }),
    false,
  );

  assert.deepEqual(getShapeState().toJSON(), DEFAULT_SHAPE);
  assert.equal(calls, 0);
});

test("shape subscribers receive independent snapshots", (t) => {
  let first;
  let second;

  const unsubscribeFirst = subscribeToShapeState((shape) => {
    first = shape;
    shape.scale = 999;
  });

  const unsubscribeSecond = subscribeToShapeState((shape) => {
    second = shape;
  });

  t.after(unsubscribeFirst);
  t.after(unsubscribeSecond);

  updateShapeState({ scale: 10 });

  assert.notEqual(first, second);
  assert.equal(first.scale, 999);
  assert.equal(second.scale, 10);
  assert.equal(getShapeState().scale, 10);
});

test("shared shape event payload is immutable", (t) => {
  let received;

  const unsubscribe = eventBus.subscribe("shape-state-changed", (shape) => {
    received = shape;
  });

  t.after(unsubscribe);

  updateShapeState({ scale: 10 });

  assert.ok(Object.isFrozen(received));
  assert.equal(received.scale, 10);
});

test("shape subscriptions reject invalid callbacks", () => {
  assert.throws(() => subscribeToShapeState(null), TypeError);
});
