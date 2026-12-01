// ============================================================
// tests/thumbnail-artwork.test.js
// ============================================================
//
// WHAT: Artwork thumbnail dimension regression tests.
// REQ: Preserve aspect ratio and avoid upscaling.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import {
  getThumbnailDimensions,
  DEFAULT_THUMBNAIL_SIZE,
} from "../services/thumbnail-artwork.js";

test("default thumbnail limit is 256 pixels", () => {
  assert.equal(DEFAULT_THUMBNAIL_SIZE, 256);
});

test("landscape thumbnail preserves aspect ratio", () => {
  assert.deepEqual(
    getThumbnailDimensions(1200, 800),
    {
      width: 256,
      height: 171,
    },
  );
});

test("portrait thumbnail preserves aspect ratio", () => {
  assert.deepEqual(
    getThumbnailDimensions(800, 1200),
    {
      width: 171,
      height: 256,
    },
  );
});

test("square artwork produces square thumbnail", () => {
  assert.deepEqual(
    getThumbnailDimensions(1000, 1000),
    {
      width: 256,
      height: 256,
    },
  );
});

test("small artwork is not enlarged", () => {
  assert.deepEqual(
    getThumbnailDimensions(240, 200),
    {
      width: 240,
      height: 200,
    },
  );
});

test("custom thumbnail size is supported", () => {
  assert.deepEqual(
    getThumbnailDimensions(1000, 500, 128),
    {
      width: 128,
      height: 64,
    },
  );
});

test("extreme aspect ratio preserves at least one pixel", () => {
  assert.deepEqual(
    getThumbnailDimensions(10000, 1),
    {
      width: 256,
      height: 1,
    },
  );
});

test("invalid image dimensions are rejected", () => {
  for (const width of [
    0,
    -1,
    1.5,
    NaN,
    Infinity,
  ]) {
    assert.throws(
      () => getThumbnailDimensions(width, 200),
      RangeError,
    );
  }
});

test("invalid thumbnail size is rejected", () => {
  for (const size of [
    0,
    -1,
    1.5,
    Infinity,
  ]) {
    assert.throws(
      () => getThumbnailDimensions(200, 200, size),
      RangeError,
    );
  }
});