// ============================================================
// tests/collection-entry.test.js
// ============================================================
//
// WHAT: Collection record model regression tests.
// REQ: Preserve independent artwork snapshots.
// REQ: Validate collection metadata and picture structure.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import {
  createCollectionEntry,
  normalizeCollectionName,
  COLLECTION_ENTRY_VERSION,
} from "../models/CollectionEntry.js";

import {
  createPictureDefinition,
} from "./fixtures/picture-definition.js";

function makeEntry(overrides = {}) {
  return createCollectionEntry({
    name: "Test creation",
    picture: createPictureDefinition(),
    ...overrides,
  });
}

// === IDENTITY AND METADATA ===

test("collection entry receives stable identity", () => {
  const entry = makeEntry();

  assert.equal(typeof entry.id, "string");
  assert.ok(entry.id.length > 0);

  const restored = createCollectionEntry(entry);

  assert.equal(restored.id, entry.id);
});

test("independent creations receive distinct identities", () => {
  assert.notEqual(
    makeEntry().id,
    makeEntry().id,
  );
});

test("collection entry preserves schema version", () => {
  assert.equal(
    makeEntry().schemaVersion,
    COLLECTION_ENTRY_VERSION,
  );
});

test("unsupported record version is rejected", () => {
  assert.throws(
    () => makeEntry({ schemaVersion: 999 }),
    RangeError,
  );
});

test("collection name trims surrounding whitespace", () => {
  assert.equal(
    normalizeCollectionName("  Northern Lights  "),
    "Northern Lights",
  );
});

test("blank collection name is rejected", () => {
  assert.throws(
    () => makeEntry({ name: "   " }),
    RangeError,
  );
});

test("non-string collection name is rejected", () => {
  assert.throws(
    () => makeEntry({ name: 42 }),
    TypeError,
  );
});

test("excessively long collection name is rejected", () => {
  assert.throws(
    () => makeEntry({ name: "a".repeat(121) }),
    RangeError,
  );
});

test("collection timestamps are initialized together", () => {
  const entry = makeEntry();

  assert.equal(entry.createdAt, entry.updatedAt);
  assert.ok(Number.isFinite(Date.parse(entry.createdAt)));
});

test("creation timestamp is preserved", () => {
  const entry = makeEntry({
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T13:00:00.000Z",
  });

  assert.equal(
    entry.createdAt,
    "2026-12-01T12:00:00.000Z",
  );
});

test("invalid timestamp is rejected", () => {
  assert.throws(
    () => makeEntry({ createdAt: "invalid" }),
    RangeError,
  );
});

test("modification cannot precede creation", () => {
  assert.throws(
    () => makeEntry({
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    }),
    RangeError,
  );
});

test("collection preserves discovery provenance", () => {
  const entry = makeEntry({
    source: "https://example.com/artwork.mandart",
    sourceName: "Original discovery",
  });

  assert.equal(
    entry.source,
    "https://example.com/artwork.mandart",
  );

  assert.equal(entry.sourceName, "Original discovery");
});

// === INDEPENDENT ARTWORK SNAPSHOTS ===

test("collection preserves complete picture definition", () => {
  const picture = createPictureDefinition();

  const entry = makeEntry({ picture });

  assert.deepEqual(entry.picture, picture);
});

test("collection picture does not share mutable references", () => {
  const picture = createPictureDefinition();

  const entry = makeEntry({ picture });

  const original = entry.picture.hues[0].r;

  picture.hues[0].r = 42;

  assert.equal(entry.picture.hues[0].r, original);
});

test("collection preserves numerical precision", () => {
  const picture = createPictureDefinition({
    xCenter: -0.743643887037151,
    yCenter: 0.13182590420533,
    scale: 1e12,
  });

  const entry = makeEntry({ picture });

  assert.equal(entry.picture.xCenter, picture.xCenter);
  assert.equal(entry.picture.yCenter, picture.yCenter);
  assert.equal(entry.picture.scale, picture.scale);
});

test("collection preserves signed zero", () => {
  const picture = createPictureDefinition({
    yCenter: -0,
  });

  const entry = makeEntry({ picture });

  assert.ok(Object.is(entry.picture.yCenter, -0));
});

test("invalid mathematical values are rejected", () => {
  assert.throws(
    () => makeEntry({
      picture: createPictureDefinition({
        scale: Infinity,
      }),
    }),
    RangeError,
  );
});

test("empty palette is rejected", () => {
  assert.throws(
    () => makeEntry({
      picture: createPictureDefinition({
        hues: [],
      }),
    }),
    RangeError,
  );
});

test("invalid image dimensions are rejected", () => {
  assert.throws(
    () => makeEntry({
      picture: createPictureDefinition({
        imageWidth: 0,
      }),
    }),
    RangeError,
  );
});

// === EDITING METADATA ===

test("palette locks default to unlocked", () => {
  const entry = makeEntry();

  assert.deepEqual(
    entry.paletteLocks,
    entry.picture.hues.map(() => false),
  );
});

test("palette locks are preserved independently", () => {
  const picture = createPictureDefinition();

  const locks = picture.hues.map(
    (_, index) => index === 0,
  );

  const entry = makeEntry({
    picture,
    paletteLocks: locks,
  });

  locks[0] = false;

  assert.equal(entry.paletteLocks[0], true);
});

test("incorrect lock count is rejected", () => {
  assert.throws(
    () => makeEntry({ paletteLocks: [] }),
    RangeError,
  );
});

// === OPTIONAL THUMBNAILS ===

test("thumbnail is optional", () => {
  assert.equal(makeEntry().thumbnail, null);
});

test("thumbnail image Blob is preserved", async () => {
  const thumbnail = new Blob(
    [new Uint8Array([1, 2, 3])],
    { type: "image/png" },
  );

  const entry = makeEntry({ thumbnail });

  assert.equal(entry.thumbnail.type, "image/png");

  assert.deepEqual(
    new Uint8Array(
      await entry.thumbnail.arrayBuffer(),
    ),
    new Uint8Array([1, 2, 3]),
  );
});

test("non-image thumbnail is rejected", () => {
  assert.throws(
    () => makeEntry({
      thumbnail: new Blob(
        ["text"],
        { type: "text/plain" },
      ),
    }),
    TypeError,
  );
});

// === RESTORATION VALIDATION ===

test("collection rejects invalid mathematical parameters", () => {
  for (const updates of [
    { iterationsMax: 0 },
    { rSqLimit: 1 },
    { mandPowerReal: 2.5 },
    { dFIterMin: -1 },
    { imageWidth: 4_294_967_296 },
  ]) {
    assert.throws(
      () => makeEntry({
        picture: createPictureDefinition(updates),
      }),
      RangeError,
    );
  }
});

test("collection rejects invalid artistic parameters", () => {
  for (const updates of [
    { nBlocks: 0 },
    { nBlocks: 1.5 },
    { spacingColorNear: 0 },
    { spacingColorFar: -1 },
    { yY: -0.1 },
    { yY: 1.1 },
  ]) {
    assert.throws(
      () => makeEntry({
        picture: createPictureDefinition(updates),
      }),
      RangeError,
    );
  }
});