// ============================================================
// tests/site-draft.test.js
// ============================================================
//
// WHAT: Validate draft mathematical site editing.
//
// WHY: Mathematical navigation must not silently round,
//      corrupt, or prematurely commit mathematical inputs.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import ShapeInputs from "../models/ShapeInputs.js";

import {
  createSiteDraft,
  parseSiteNumber,
  validateSiteDraft,
  hasSiteChanges,
  zoomSiteScale,
} from "../utils/site-draft.js";

// === DRAFT REPRESENTATION ===

test("site draft preserves committed numerical values", () => {
  const shape = new ShapeInputs({
    x_center: -0.743643887037151,
    y_center: 0.13182590420533,
    scale: 1e12,
  });

  const draft = createSiteDraft(shape);
  const result = validateSiteDraft(draft);

  assert.equal(result.valid, true);
  assert.deepEqual(result.values, shape.toJSON());
});

test("site draft preserves signed zero", () => {
  const shape = new ShapeInputs({
    x_center: -0,
  });

  const draft = createSiteDraft(shape);

  assert.equal(draft.x_center, "-0");

  assert.ok(
    Object.is(parseSiteNumber(draft.x_center), -0),
  );
});

test("editing a draft does not modify the original shape", () => {
  const shape = new ShapeInputs();
  const draft = createSiteDraft(shape);

  draft.x_center = "-0.75";

  assert.equal(shape.x_center, 0);
});

// === NUMERIC INPUT ===

test("accept decimal and scientific notation", () => {
  assert.equal(parseSiteNumber("-0.75"), -0.75);
  assert.equal(parseSiteNumber("1e15"), 1e15);
  assert.equal(parseSiteNumber(".125"), 0.125);
  assert.equal(parseSiteNumber("1."), 1);
});

test("reject incomplete and invalid numeric input", () => {
  for (const value of [
    "",
    " ",
    "-",
    ".",
    "1e",
    "1e-",
    "NaN",
    "Infinity",
    "0x10",
    "1,000",
    "1e999",
  ]) {
    assert.equal(parseSiteNumber(value), null);
  }
});

test("preserve a representable adjacent coordinate", () => {
  const first = parseSiteNumber("-0.75");
  const second = parseSiteNumber("-0.7500000000000001");

  assert.notEqual(first, second);
});

// === VALIDATION ===

test("unchanged site is valid", () => {
  const shape = new ShapeInputs();
  const draft = createSiteDraft(shape);

  assert.equal(validateSiteDraft(draft).valid, true);
  assert.equal(hasSiteChanges(draft, shape), false);
});

test("reject invalid image dimensions", () => {
  const draft = createSiteDraft(new ShapeInputs());

  draft.image_width = "0";
  draft.image_height = "12.5";

  const result = validateSiteDraft(draft);

  assert.equal(result.valid, false);
  assert.ok(result.errors.image_width);
  assert.ok(result.errors.image_height);
});

test("reject nonpositive magnification", () => {
  const draft = createSiteDraft(new ShapeInputs());

  draft.scale = "0";

  assert.equal(validateSiteDraft(draft).valid, false);
});

test("reject noninteger exponent", () => {
  const draft = createSiteDraft(new ShapeInputs());

  draft.mand_power_real = "2.5";

  assert.equal(validateSiteDraft(draft).valid, false);
});

test("detect small representable coordinate changes", () => {
  const shape = new ShapeInputs({
    x_center: -0.75,
  });

  const draft = createSiteDraft(shape);

  draft.x_center = "-0.7500000000000001";

  assert.equal(hasSiteChanges(draft, shape), true);
});

// === MAGNIFICATION ===

test("zoom in by two", () => {
  assert.equal(zoomSiteScale("400", 2, "in"), "800");
});

test("zoom out by two", () => {
  assert.equal(zoomSiteScale("400", 2, "out"), "200");
});

test("support custom zoom multiplier", () => {
  assert.equal(zoomSiteScale("400", 5, "in"), "2000");
});

test("reject invalid zoom operations", () => {
  assert.equal(zoomSiteScale("0", 2, "in"), null);
  assert.equal(zoomSiteScale("400", 1, "in"), null);
  assert.equal(zoomSiteScale("400", 2, "invalid"), null);
  assert.equal(zoomSiteScale("1e308", 10, "in"), null);
});
