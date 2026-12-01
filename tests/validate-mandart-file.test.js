// ============================================================
// tests/validate-mandart-file.test.js
// ============================================================
// WHAT: Verify validateMandArtState accepts every known
//       .mandart file shape and rejects malformed input.
//
// WHY: Frame70 failed to load because mandColor appears in
//      more than one form across the catalog.
//
// REQ: Accept mandColor absent.
// REQ: Accept mandColor as an array of 3 numbers.
// REQ: Accept mandColor as a hue-shaped object.
// REQ: Reject malformed mandColor and missing required fields.
//
// RUN: npm test
// ============================================================

import { test, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateMandArtState } from "../services/validate-mandart-file.js";
import { createPictureDefinition } from "../e2e/helpers/artwork.js";

// === Test Fixtures ===

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXAMPLES_DIR = path.join(ROOT, "examples");

function readMandart(file) {
  // OBS: Some files carry a UTF-8 byte order mark.
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

function makeState(overrides = {}) {
  const state = readMandart(path.join(EXAMPLES_DIR, "bright.mandart"));
  delete state.mandColor;
  return { ...state, ...overrides };
}

// OBS: The shape used by catalog files such as Frame70.
const HUE_SHAPED = {
  id: "14D56F67-07EC-4A7E-9383-C1F048AD0FD0",
  num: 0,
  r: 0,
  g: 0,
  b: 0,
  color: { red: 0, green: 0, blue: 0 },
};

function findMandartFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === ".git" ? [] : findMandartFiles(full);
    }
    return entry.name.endsWith(".mandart") ? [full] : [];
  });
}

// WHY: The validator logs every failure; keep test output readable.
mock.method(console, "error", () => {});

// === Accepted Shapes ===

test("accepts a state with mandColor absent", () => {
  assert.equal(validateMandArtState(makeState()), true);
});

test("accepts mandColor as an array of 3 numbers", () => {
  assert.equal(validateMandArtState(makeState({ mandColor: [0, 0, 0] })), true);
});

test("accepts mandColor as a hue-shaped object", () => {
  assert.equal(
    validateMandArtState(makeState({ mandColor: HUE_SHAPED })),
    true,
  );
});

test("accepts every file in examples/", () => {
  const files = findMandartFiles(EXAMPLES_DIR);
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.equal(validateMandArtState(readMandart(file)), true, file);
  }
});

// === Rejected Shapes ===

test("rejects malformed mandColor values", () => {
  const bad = [
    [0, 0],
    [0, 0, 0, 0],
    [0, "0", 0],
    {},
    null,
    "black",
    { ...HUE_SHAPED, color: { red: 0, green: 0 } },
    { ...HUE_SHAPED, color: { red: 0, green: 0, blue: "0" } },
  ];
  for (const mandColor of bad) {
    assert.equal(
      validateMandArtState(makeState({ mandColor })),
      false,
      JSON.stringify(mandColor),
    );
  }
});

test("rejects a state missing a required field", () => {
  const state = makeState();
  delete state.nBlocks;
  assert.equal(validateMandArtState(state), false);
});

test("rejects a non-numeric mandPowerReal", () => {
  assert.equal(validateMandArtState(makeState({ mandPowerReal: "2" })), false);
});

// === MORE ===

test("accepts absent interior color", () => {
  const picture = createPictureDefinition();

  delete picture.mandColor;

  assert.equal(validateMandArtState(picture), true);
});

test("accepts array interior color", () => {
  const picture = createPictureDefinition({
    mandColor: [25, 100, 200],
  });

  assert.equal(validateMandArtState(picture), true);
});

test("accepts historical hue-shaped interior color", () => {
  const picture = createPictureDefinition({
    mandColor: {
      id: "interior",
      num: 0,
      r: 25,
      g: 100,
      b: 200,
      color: {
        red: 25 / 255,
        green: 100 / 255,
        blue: 200 / 255,
      },
    },
  });

  assert.equal(validateMandArtState(picture), true);
});

test("rejects malformed interior colors", () => {
  for (const mandColor of [
    null,
    "black",
    [],
    [0, 0],
    [0, 0, "0"],
    {},
    { color: { red: 0, green: 0 } },
  ]) {
    const picture = createPictureDefinition({ mandColor });

    assert.equal(validateMandArtState(picture), false);
  }
});


