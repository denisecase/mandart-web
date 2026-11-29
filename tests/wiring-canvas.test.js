// ============================================================
// tests/wiring-canvas.test.js
// ============================================================
// WHAT: Verify MandArt canvas rendering event coordination.
//
// WHY: Mathematical and artistic changes require rendering,
//      while unrelated application changes do not.
//
// REQ: Render when shape or color inputs change.
// REQ: Render once for coordinated application updates.
// REQ: Preserve exact numerical change detection.
// REQ: Ignore unrelated file and selection changes.
// REQ: Preserve explicit forced rendering.
// REQ: Prevent duplicate rendering subscriptions.
// REQ: Support controlled disposal and reinitialization.
//
// RUN: npm test
// ============================================================

import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  eventBus,
  initState,
  getState,
  updateState,
  resetState,
} from "../state/state-all.js";

import { updateShapeState } from "../state/state-shape-inputs.js";

import { updateColorState } from "../state/state-color-inputs.js";

import { updateFileState } from "../state/state-file.js";

import { setCatalogSelection } from "../state/state-dropdown-file-select.js";

import {
  initCanvasWiring,
  disposeCanvasWiring,
} from "../wiring/wiring-canvas.js";

// === Test Fixtures ===

function makeColorUpdate() {
  return {
    n_blocks: 20,
    hues: [
      [1, 255, 0, 0],
      [2, 0, 255, 0],
      [3, 0, 0, 255],
    ],
  };
}

function makeShapeUpdate() {
  return {
    image_width: 800,
    image_height: 600,
    scale: 100,
  };
}

function makeRenderRecorder() {
  const requests = [];

  return {
    requests,

    render() {
      requests.push(getState());
      return Promise.resolve(true);
    },
  };
}

// REQ: Initialize application state synchronization.
initState();

// WHY: Prevent singleton subscriptions from leaking between tests.
beforeEach(() => {
  disposeCanvasWiring();
  resetState();
});

afterEach(() => {
  disposeCanvasWiring();
});

// === Initialization ===

test("canvas wiring initializes without rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  assert.equal(recorder.requests.length, 0);
});

test("canvas wiring initializes without a browser", () => {
  const recorder = makeRenderRecorder();

  assert.doesNotThrow(() => {
    initCanvasWiring(recorder.render);
  });
});

test("repeated initialization does not duplicate rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);
  initCanvasWiring(recorder.render);
  initCanvasWiring(recorder.render);

  updateShapeState({
    scale: 200,
  });

  assert.equal(recorder.requests.length, 1);
});

// === Mathematical Shape Changes ===

test("shape state changes request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateShapeState(makeShapeUpdate());

  assert.equal(recorder.requests.length, 1);
});

test("shape rendering requests contain current shape state", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateShapeState(makeShapeUpdate());

  const request = recorder.requests[0];

  assert.equal(request.shape.image_width, 800);
  assert.equal(request.shape.image_height, 600);
  assert.equal(request.shape.scale, 100);
});

test("unchanged shape state does not request rendering", () => {
  const recorder = makeRenderRecorder();

  updateShapeState(makeShapeUpdate());

  initCanvasWiring(recorder.render);

  updateShapeState(makeShapeUpdate());

  assert.equal(recorder.requests.length, 0);
});

test("small mathematical changes request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateShapeState({
    scale: 1 + Number.EPSILON,
  });

  assert.equal(recorder.requests.length, 1);

  assert.equal(recorder.requests[0].shape.scale, 1 + Number.EPSILON);
});

// === Artistic Color Changes ===

test("color state changes request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateColorState(makeColorUpdate());

  assert.equal(recorder.requests.length, 1);
});

test("color rendering requests contain current palette", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateColorState(makeColorUpdate());

  const request = recorder.requests[0];

  assert.equal(request.color.n_blocks, 20);

  assert.deepEqual(request.color.colors, [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
  ]);
});

test("unchanged color state does not request rendering", () => {
  const recorder = makeRenderRecorder();

  updateColorState(makeColorUpdate());

  initCanvasWiring(recorder.render);

  updateColorState(makeColorUpdate());

  assert.equal(recorder.requests.length, 0);
});

test("palette reordering requests rendering", () => {
  const recorder = makeRenderRecorder();

  updateColorState(makeColorUpdate());

  initCanvasWiring(recorder.render);

  updateColorState({
    hues: [
      [1, 0, 0, 255],
      [2, 255, 0, 0],
      [3, 0, 255, 0],
    ],
  });

  assert.equal(recorder.requests.length, 1);

  assert.deepEqual(recorder.requests[0].color.colors[0], [0, 0, 255]);
});

test("Mandelbrot interior color changes request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateColorState({
    mand_color: [12, 34, 56],
  });

  assert.equal(recorder.requests.length, 1);

  assert.deepEqual(recorder.requests[0].color.mand_color, [12, 34, 56]);
});

// === Coordinated Application Updates ===

test("coordinated shape and color changes request rendering once", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateState({
    shape: makeShapeUpdate(),
    color: makeColorUpdate(),
  });

  assert.equal(recorder.requests.length, 1);
});

test("coordinated rendering uses complete resulting inputs", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateState({
    shape: makeShapeUpdate(),
    color: makeColorUpdate(),
    file: {
      currentFilename: "Discovery.mandart",
      source: "local",
    },
  });

  assert.equal(recorder.requests.length, 1);

  const request = recorder.requests[0];

  assert.equal(request.shape.scale, 100);
  assert.equal(request.shape.image_width, 800);
  assert.equal(request.shape.image_height, 600);
  assert.equal(request.color.n_blocks, 20);
  assert.equal(request.color.n_colors, 3);

  assert.equal(request.file.currentFilename, "Discovery.mandart");
});

test("unchanged coordinated updates do not request rendering", () => {
  const recorder = makeRenderRecorder();

  const updates = {
    shape: makeShapeUpdate(),
    color: makeColorUpdate(),
  };

  updateState(updates);

  initCanvasWiring(recorder.render);

  updateState(updates);

  assert.equal(recorder.requests.length, 0);
});

test("separate shape and color changes request separate renders", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateShapeState(makeShapeUpdate());
  updateColorState(makeColorUpdate());

  assert.equal(recorder.requests.length, 2);
});

// === Unrelated State Changes ===

test("filename changes do not request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateFileState({
    currentFilename: "Discovery.mandart",
  });

  assert.equal(recorder.requests.length, 0);
});

test("unsaved-change metadata does not request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateFileState({
    isModified: true,
  });

  assert.equal(recorder.requests.length, 0);
});

test("catalog selection changes do not request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  setCatalogSelection("https://example.com/Discovery.mandart");

  assert.equal(recorder.requests.length, 0);
});

test("catalog file synchronization does not request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateFileState({
    currentFilename: "https://example.com/Discovery.mandart",
    source: "catalog",
  });

  assert.equal(recorder.requests.length, 0);
});

test("unrelated events do not request rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  eventBus.emit("file-json-fetched");
  eventBus.emit("file-clean");
  eventBus.emit("shape-updated");

  assert.equal(recorder.requests.length, 0);
});

test("invalid shape updates do not request rendering", (t) => {
  t.mock.method(console, "error", () => {});

  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateShapeState({
    scale: 0,
  });

  assert.equal(recorder.requests.length, 0);
});

test("invalid color updates do not request rendering", (t) => {
  t.mock.method(console, "error", () => {});

  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  updateColorState({
    n_blocks: 0,
  });

  assert.equal(recorder.requests.length, 0);
});

// === Explicit Rendering Requests ===

test("force-render-canvas requests rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  eventBus.emit("force-render-canvas");

  assert.equal(recorder.requests.length, 1);
});

test("forced rendering supports unchanged inputs", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  eventBus.emit("force-render-canvas");
  eventBus.emit("force-render-canvas");

  assert.equal(recorder.requests.length, 2);
});

test("forced rendering uses current application state", () => {
  const recorder = makeRenderRecorder();

  updateState({
    shape: makeShapeUpdate(),
    color: makeColorUpdate(),
  });

  initCanvasWiring(recorder.render);

  eventBus.emit("force-render-canvas");

  assert.deepEqual(recorder.requests[0], getState());
});

test("unrelated changes after forced rendering do not render", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  eventBus.emit("force-render-canvas");

  updateFileState({
    isModified: true,
  });

  assert.equal(recorder.requests.length, 1);
});

// === Render Readiness Boundary ===

test("clearing the palette requests render readiness evaluation", () => {
  const recorder = makeRenderRecorder();

  updateColorState(makeColorUpdate());

  initCanvasWiring(recorder.render);

  updateColorState({
    hues: [],
  });

  // REQ: Notify the renderer even when inputs become
  //      unrenderable so it can invalidate older requests.
  // OBS: The renderer, not wiring, protects the WASM engine.
  assert.equal(recorder.requests.length, 1);
  assert.equal(recorder.requests[0].color.n_colors, 0);
});

// === Disposal & Reinitialization ===

test("disposed canvas wiring ignores state changes", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  disposeCanvasWiring();

  updateShapeState(makeShapeUpdate());
  updateColorState(makeColorUpdate());

  assert.equal(recorder.requests.length, 0);
});

test("disposed canvas wiring ignores forced rendering", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  disposeCanvasWiring();

  eventBus.emit("force-render-canvas");

  assert.equal(recorder.requests.length, 0);
});

test("canvas wiring disposal is idempotent", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  assert.doesNotThrow(() => {
    disposeCanvasWiring();
    disposeCanvasWiring();
  });
});

test("canvas wiring supports reinitialization", () => {
  const first = makeRenderRecorder();
  const second = makeRenderRecorder();

  initCanvasWiring(first.render);

  disposeCanvasWiring();

  initCanvasWiring(second.render);

  updateShapeState(makeShapeUpdate());

  assert.equal(first.requests.length, 0);
  assert.equal(second.requests.length, 1);
});

test("canvas wiring reinitialization establishes a new baseline", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  disposeCanvasWiring();

  updateShapeState(makeShapeUpdate());

  initCanvasWiring(recorder.render);

  updateFileState({
    isModified: true,
  });

  assert.equal(recorder.requests.length, 0);
});

// === Application Reset ===

test("resetting changed artwork requests rendering once", () => {
  const recorder = makeRenderRecorder();

  updateState({
    shape: makeShapeUpdate(),
    color: makeColorUpdate(),
  });

  initCanvasWiring(recorder.render);

  resetState();

  assert.equal(recorder.requests.length, 1);
});

test("resetting unchanged application state does not render", () => {
  const recorder = makeRenderRecorder();

  initCanvasWiring(recorder.render);

  resetState();

  assert.equal(recorder.requests.length, 0);
});
