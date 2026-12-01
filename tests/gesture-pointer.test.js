// ============================================================
// tests/gesture-pointer.test.js
// ============================================================
//
// WHAT: Verify general-purpose pointer gesture coordination.
//
// REQ: Support mouse, touch, and stylus.
// REQ: Support single-pointer and multi-pointer interactions.
// REQ: Preserve independent snapshots.
// REQ: Distinguish incidental movement from intentional gestures.
// REQ: Support cancellation and resource cleanup.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createPointerGesture,
} from "../utils/gesture-pointer.js";

// === TEST FIXTURES ===

class PointerSurface extends EventTarget {
  captures = new Set();

  setPointerCapture(id) {
    this.captures.add(id);
  }

  hasPointerCapture(id) {
    return this.captures.has(id);
  }

  releasePointerCapture(id) {
    this.captures.delete(id);
  }
}

function emit(
  surface,
  type,
  {
    id = 1,
    pointerType = "mouse",
    x = 100,
    y = 200,
    button = 0,
  } = {},
) {
  const event = new Event(type, {
    cancelable: true,
  });

  Object.assign(event, {
    pointerId: id,
    pointerType,
    clientX: x,
    clientY: y,
    button,
  });

  surface.dispatchEvent(event);

  return event;
}

function createFixture(options = {}) {
  const surface = new PointerSurface();

  const events = {
    starts: [],
    moves: [],
    changes: [],
    ends: [],
    cancellations: [],
  };

  const gesture = createPointerGesture(surface, {
    onStart: (value) => events.starts.push(value),
    onMove: (value) => events.moves.push(value),

    onPointersChanged: (value, reason) =>
      events.changes.push({ value, reason }),

    onEnd: (value) => events.ends.push(value),

    onCancel: (value, reason) =>
      events.cancellations.push({ value, reason }),

    ...options,
  });

  return { surface, gesture, events };
}

// === INITIATION ===

test("pointer down begins tracking and captures pointer", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  assert.equal(gesture.isTracking(), true);
  assert.equal(gesture.isActivated(), false);
  assert.equal(surface.hasPointerCapture(1), true);
  assert.equal(events.starts.length, 1);
});

test("mouse touch and stylus use the same lifecycle", () => {
  for (const pointerType of ["mouse", "touch", "pen"]) {
    const { surface, gesture, events } = createFixture();

    emit(surface, "pointerdown", { pointerType });

    emit(surface, "pointermove", {
      pointerType,
      x: 120,
      y: 220,
    });

    emit(surface, "pointerup", {
      pointerType,
      x: 120,
      y: 220,
    });

    assert.equal(events.starts.length, 1);
    assert.equal(events.moves.length, 1);
    assert.equal(events.ends.length, 1);

    assert.equal(
      events.ends[0].changedPointer.type,
      pointerType,
    );

    assert.equal(gesture.isTracking(), false);
  }
});

test("non-primary mouse button does not begin gesture", () => {
  const { surface, gesture } = createFixture();

  emit(surface, "pointerdown", { button: 2 });

  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
});

test("duplicate pointer down is ignored", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointerdown");

  assert.equal(events.starts.length, 1);
  assert.equal(gesture.getSnapshot().pointerCount, 1);
});

test("failed pointer capture does not begin gesture", () => {
  const { surface, gesture, events } = createFixture();

  surface.setPointerCapture = () => {
    throw new Error("Pointer is no longer active.");
  };

  emit(surface, "pointerdown");

  assert.equal(gesture.isTracking(), false);
  assert.equal(events.starts.length, 0);
});

// === MOVEMENT ===

test("movement below threshold does not activate gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 101,
    y: 201,
  });

  assert.equal(gesture.isActivated(), false);
  assert.equal(events.moves.length, 0);
});

test("movement reaching threshold activates gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 104,
    y: 200,
  });

  assert.equal(gesture.isActivated(), true);
  assert.equal(events.moves.length, 1);
});

test("movement threshold supports diagonal displacement", () => {
  const { surface, gesture } = createFixture({
    movementThreshold: 5,
  });

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 103,
    y: 204,
  });

  assert.equal(gesture.isActivated(), true);
});

test("zero threshold activates immediately", () => {
  const { surface, gesture } = createFixture({
    movementThreshold: 0,
  });

  emit(surface, "pointerdown");

  assert.equal(gesture.isActivated(), true);
});

test("movement remains relative to initial pointer position", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 120,
    y: 210,
  });

  emit(surface, "pointermove", {
    x: 150,
    y: 180,
  });

  assert.deepEqual(
    events.moves.at(-1).changedPointer.delta,
    { x: 50, y: -20 },
  );
});

test("activated gesture remains active when returning to origin", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 120,
  });

  emit(surface, "pointermove");

  assert.equal(gesture.isActivated(), true);
  assert.equal(events.moves.length, 2);

  assert.deepEqual(
    events.moves.at(-1).changedPointer.delta,
    { x: 0, y: 0 },
  );
});

test("untracked pointer movement is ignored", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    id: 99,
    x: 300,
  });

  assert.equal(events.moves.length, 0);
});

test("invalid pointer movement is ignored", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: Infinity,
  });

  assert.equal(events.moves.length, 0);

  assert.deepEqual(
    gesture.getSnapshot().pointers[0].current,
    { x: 100, y: 200 },
  );
});

test("pointer snapshots cannot mutate internal state", () => {
  const { surface, gesture } = createFixture();

  emit(surface, "pointerdown");

  const first = gesture.getSnapshot();

  first.pointers[0].start.x = 999;
  first.pointers[0].current.y = 999;
  first.pointers.length = 0;

  const current = gesture.getSnapshot();

  assert.equal(current.pointerCount, 1);

  assert.deepEqual(
    current.pointers[0].start,
    { x: 100, y: 200 },
  );

  assert.deepEqual(
    current.pointers[0].current,
    { x: 100, y: 200 },
  );
});

// === COMPLETION ===

test("pointer up completes gesture and releases capture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 120 });
  emit(surface, "pointerup", { x: 120 });

  assert.equal(events.ends.length, 1);
  assert.equal(events.ends[0].activated, true);
  assert.equal(gesture.isTracking(), false);
  assert.equal(gesture.isActivated(), false);
  assert.equal(surface.captures.size, 0);
});

test("click completes without activating gesture", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointerup");

  assert.equal(events.ends.length, 1);
  assert.equal(events.ends[0].activated, false);
});

test("completion includes final pointer position", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointermove", {
    x: 120,
  });

  emit(surface, "pointerup", {
    x: 150,
    y: 250,
  });

  assert.deepEqual(
    events.ends[0].changedPointer.delta,
    { x: 50, y: 50 },
  );
});

test("final displacement can activate gesture", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");

  emit(surface, "pointerup", {
    x: 150,
  });

  assert.equal(events.ends[0].activated, true);
});

test("normal capture loss after completion is ignored", () => {
  const { surface, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointerup");
  emit(surface, "lostpointercapture");

  assert.equal(events.ends.length, 1);
  assert.equal(events.cancellations.length, 0);
});

test("controller supports consecutive gestures", () => {
  const { surface, gesture, events } = createFixture();

  for (let i = 0; i < 3; i++) {
    emit(surface, "pointerdown");
    emit(surface, "pointermove", { x: 120 });
    emit(surface, "pointerup", { x: 120 });
  }

  assert.equal(events.starts.length, 3);
  assert.equal(events.ends.length, 3);
  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
});

// === MULTI-POINTER INTERACTIONS ===

test("second pointer joins existing gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", {
    id: 1,
    pointerType: "touch",
  });

  emit(surface, "pointerdown", {
    id: 2,
    pointerType: "touch",
    x: 300,
    y: 400,
  });

  assert.equal(events.starts.length, 1);
  assert.equal(events.changes.length, 1);
  assert.equal(events.changes[0].reason, "added");
  assert.equal(gesture.getSnapshot().pointerCount, 2);
  assert.equal(surface.captures.size, 2);
});

test("simultaneous pointers retain independent positions", () => {
  const { surface, gesture } = createFixture();

  emit(surface, "pointerdown", {
    id: 1,
    pointerType: "touch",
    x: 100,
    y: 200,
  });

  emit(surface, "pointerdown", {
    id: 2,
    pointerType: "touch",
    x: 300,
    y: 400,
  });

  emit(surface, "pointermove", {
    id: 1,
    pointerType: "touch",
    x: 120,
    y: 230,
  });

  emit(surface, "pointermove", {
    id: 2,
    pointerType: "touch",
    x: 350,
    y: 450,
  });

  const { pointers } = gesture.getSnapshot();

  assert.deepEqual(
    pointers[0].delta,
    { x: 20, y: 30 },
  );

  assert.deepEqual(
    pointers[1].delta,
    { x: 50, y: 50 },
  );
});

test("movement of second pointer can activate gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", {
    id: 1,
    pointerType: "touch",
  });

  emit(surface, "pointerdown", {
    id: 2,
    pointerType: "touch",
    x: 300,
  });

  emit(surface, "pointermove", {
    id: 2,
    pointerType: "touch",
    x: 320,
  });

  assert.equal(gesture.isActivated(), true);
  assert.equal(events.moves.length, 1);
  assert.equal(events.moves[0].changedPointer.id, 2);
});

test("pointer limit prevents additional pointers", () => {
  const { surface, gesture, events } = createFixture({
    maxPointers: 2,
  });

  for (const id of [1, 2, 3]) {
    emit(surface, "pointerdown", {
      id,
      pointerType: "touch",
    });
  }

  assert.equal(gesture.getSnapshot().pointerCount, 2);
  assert.equal(surface.hasPointerCapture(3), false);
  assert.equal(events.changes.length, 1);
});

test("single-pointer controller rejects second pointer", () => {
  const { surface, gesture, events } = createFixture({
    maxPointers: 1,
  });

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });

  assert.equal(gesture.getSnapshot().pointerCount, 1);
  assert.equal(surface.captures.size, 1);
  assert.equal(events.changes.length, 0);
});

test("releasing one pointer preserves active gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", {
    id: 1,
    pointerType: "touch",
  });

  emit(surface, "pointerdown", {
    id: 2,
    pointerType: "touch",
    x: 300,
  });

  emit(surface, "pointermove", {
    id: 2,
    pointerType: "touch",
    x: 330,
  });

  emit(surface, "pointerup", {
    id: 2,
    pointerType: "touch",
    x: 340,
  });

  assert.equal(gesture.isTracking(), true);
  assert.equal(gesture.isActivated(), true);
  assert.equal(gesture.getSnapshot().pointerCount, 1);

  assert.equal(surface.hasPointerCapture(1), true);
  assert.equal(surface.hasPointerCapture(2), false);

  assert.equal(events.ends.length, 0);

  const change = events.changes.at(-1);

  assert.equal(change.reason, "removed");
  assert.equal(change.value.changedPointer.id, 2);

  assert.deepEqual(
    change.value.changedPointer.current,
    { x: 340, y: 200 },
  );
});

test("remaining pointer continues tracking after release", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });

  emit(surface, "pointermove", {
    id: 2,
    x: 120,
  });

  emit(surface, "pointerup", {
    id: 2,
    x: 120,
  });

  emit(surface, "pointermove", {
    id: 1,
    x: 150,
  });

  assert.equal(gesture.isActivated(), true);
  assert.equal(events.moves.at(-1).pointerCount, 1);

  assert.deepEqual(
    events.moves.at(-1).changedPointer.delta,
    { x: 50, y: 0 },
  );
});

test("gesture completes only when final pointer is released", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });

  emit(surface, "pointerup", { id: 1 });

  assert.equal(events.ends.length, 0);
  assert.equal(gesture.isTracking(), true);

  emit(surface, "pointerup", { id: 2 });

  assert.equal(events.ends.length, 1);
  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
});

test("new pointer may join after another pointer leaves", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });
  emit(surface, "pointerup", { id: 2 });
  emit(surface, "pointerdown", { id: 3 });

  assert.deepEqual(
    gesture.getSnapshot().pointers.map((pointer) => pointer.id),
    [1, 3],
  );

  assert.deepEqual(
    events.changes.map((change) => change.reason),
    ["added", "removed", "added"],
  );

  assert.equal(events.starts.length, 1);
  assert.equal(events.ends.length, 0);
});

// === CANCELLATION ===

test("explicit cancellation releases pointer capture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 150 });

  assert.equal(gesture.cancel("test-cancellation"), true);

  assert.equal(gesture.isTracking(), false);
  assert.equal(gesture.isActivated(), false);
  assert.equal(surface.captures.size, 0);

  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 1);

  const cancelled = events.cancellations[0];

  assert.equal(cancelled.reason, "test-cancellation");
  assert.equal(cancelled.value.activated, true);
  assert.equal(cancelled.value.pointerCount, 1);
});

test("cancellation without active pointers is a no-op", () => {
  const { gesture, events } = createFixture();

  assert.equal(gesture.cancel(), false);
  assert.equal(events.cancellations.length, 0);
});

test("unactivated gesture can be cancelled", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  assert.equal(gesture.cancel(), true);

  assert.equal(events.cancellations.length, 1);
  assert.equal(events.cancellations[0].value.activated, false);
  assert.equal(events.ends.length, 0);
  assert.equal(surface.captures.size, 0);
});

test("pointercancel cancels entire gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });

  emit(surface, "pointercancel", { id: 2 });

  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 1);

  assert.equal(
    events.cancellations[0].reason,
    "pointercancel",
  );

  assert.equal(
    events.cancellations[0].value.pointerCount,
    2,
  );
});

test("unexpected pointer capture loss cancels gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  surface.releasePointerCapture(1);

  emit(surface, "lostpointercapture");

  assert.equal(gesture.isTracking(), false);
  assert.equal(events.cancellations.length, 1);

  assert.equal(
    events.cancellations[0].reason,
    "lostpointercapture",
  );
});

test("cancellation from untracked pointer is ignored", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });

  emit(surface, "pointercancel", { id: 99 });
  emit(surface, "lostpointercapture", { id: 99 });

  assert.equal(gesture.isTracking(), true);
  assert.equal(events.cancellations.length, 0);
});

test("Escape cancels active gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 150 });

  const event = new Event("keydown", {
    cancelable: true,
  });

  Object.assign(event, { key: "Escape" });

  surface.dispatchEvent(event);

  assert.equal(event.defaultPrevented, true);
  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
  assert.equal(events.cancellations.length, 1);
  assert.equal(events.cancellations[0].reason, "escape");
});

test("Escape without active gesture is not intercepted", () => {
  const { surface, events } = createFixture();

  const event = new Event("keydown", {
    cancelable: true,
  });

  Object.assign(event, { key: "Escape" });

  surface.dispatchEvent(event);

  assert.equal(event.defaultPrevented, false);
  assert.equal(events.cancellations.length, 0);
});

test("unrelated keyboard input does not cancel gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  const event = new Event("keydown", {
    cancelable: true,
  });

  Object.assign(event, { key: "Enter" });

  surface.dispatchEvent(event);

  assert.equal(event.defaultPrevented, false);
  assert.equal(gesture.isTracking(), true);
  assert.equal(events.cancellations.length, 0);
});

test("subsequent events do not complete cancelled gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  gesture.cancel();

  emit(surface, "pointermove", { x: 150 });
  emit(surface, "pointerup", { x: 150 });
  emit(surface, "lostpointercapture");

  assert.equal(events.moves.length, 0);
  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 1);
});

test("controller remains reusable after cancellation", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  gesture.cancel();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 150 });
  emit(surface, "pointerup", { x: 150 });

  assert.equal(events.starts.length, 2);
  assert.equal(events.cancellations.length, 1);
  assert.equal(events.ends.length, 1);
  assert.equal(gesture.isTracking(), false);
});

test("reentrant cancellation does not notify twice", () => {
  let gesture;
  let cancellations = 0;

  const fixture = createFixture({
    onCancel: () => {
      cancellations++;

      assert.equal(gesture.cancel(), false);
    },
  });

  gesture = fixture.gesture;

  emit(fixture.surface, "pointerdown");

  assert.equal(gesture.cancel(), true);
  assert.equal(cancellations, 1);
});

// === DISPOSAL ===

test("disposing idle controller removes event listeners", () => {
  const { surface, gesture, events } = createFixture();

  gesture.dispose();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 150 });
  emit(surface, "pointerup", { x: 150 });

  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);

  assert.equal(events.starts.length, 0);
  assert.equal(events.moves.length, 0);
  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 0);
});

test("disposing active controller cancels gesture", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");
  emit(surface, "pointermove", { x: 150 });

  gesture.dispose();

  assert.equal(gesture.isTracking(), false);
  assert.equal(gesture.isActivated(), false);
  assert.equal(surface.captures.size, 0);

  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 1);
  assert.equal(events.cancellations[0].reason, "disposed");
});

test("disposing multi-pointer gesture releases all captures", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { id: 1 });
  emit(surface, "pointerdown", { id: 2 });

  gesture.dispose();

  assert.equal(surface.captures.size, 0);
  assert.equal(gesture.isTracking(), false);
  assert.equal(events.cancellations.length, 1);
  assert.equal(events.cancellations[0].value.pointerCount, 2);
});

test("disposal is idempotent", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  gesture.dispose();
  gesture.dispose();
  gesture.dispose();

  assert.equal(events.cancellations.length, 1);
  assert.equal(surface.captures.size, 0);
});

test("disposed controller cannot restart", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown");

  gesture.dispose();

  emit(surface, "pointerdown", { id: 2 });
  emit(surface, "pointermove", { id: 2, x: 150 });
  emit(surface, "pointerup", { id: 2, x: 150 });

  assert.equal(events.starts.length, 1);
  assert.equal(events.moves.length, 0);
  assert.equal(events.ends.length, 0);
  assert.equal(events.cancellations.length, 1);

  assert.equal(gesture.isTracking(), false);
  assert.equal(gesture.cancel(), false);
});

// === CONFIGURATION VALIDATION ===

test("reject invalid maximum pointer counts", () => {
  const surface = new PointerSurface();

  for (const maxPointers of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(
      () => createPointerGesture(surface, { maxPointers }),
      RangeError,
    );
  }
});

test("reject invalid movement thresholds", () => {
  const surface = new PointerSurface();

  for (const movementThreshold of [-1, NaN, Infinity]) {
    assert.throws(
      () => createPointerGesture(surface, { movementThreshold }),
      RangeError,
    );
  }
});

test("invalid initial pointer position is ignored", () => {
  const { surface, gesture, events } = createFixture();

  emit(surface, "pointerdown", { x: NaN });

  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
  assert.equal(events.starts.length, 0);
});

// === INITIATION FILTER ===

test("initiation filter can reject pointer down", () => {
  const { surface, gesture, events } = createFixture({
    canStart: () => false,
  });

  emit(surface, "pointerdown");

  assert.equal(gesture.isTracking(), false);
  assert.equal(surface.captures.size, 0);
  assert.equal(events.starts.length, 0);
});

test("initiation filter receives original pointer event", () => {
  const { surface, gesture } = createFixture({
    canStart: (event) => event.pointerId === 2,
  });

  emit(surface, "pointerdown", { id: 1 });

  assert.equal(gesture.isTracking(), false);

  emit(surface, "pointerdown", { id: 2 });

  assert.equal(gesture.isTracking(), true);
  assert.equal(surface.hasPointerCapture(2), true);
});