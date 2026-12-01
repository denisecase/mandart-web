// ============================================================
// tests/format-collection-backup.test.js
// ============================================================
//
// WHAT: Portable collection backup format regression tests.
// REQ: Preserve complete records and binary thumbnails.
// REQ: Reject invalid and unsupported backups.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import {
  serializeCollectionBackup,
  parseCollectionBackup,
  COLLECTION_BACKUP_FORMAT,
  COLLECTION_BACKUP_VERSION,
  MAX_THUMBNAIL_BYTES,
} from "../services/format-collection-backup.js";

import {
  createCollectionEntry,
} from "../models/CollectionEntry.js";

import {
  createPictureDefinition,
} from "./fixtures/picture-definition.js";

function makeEntry(overrides = {}) {
  return createCollectionEntry({
    id: "creation-one",
    name: "Northern Lights",

    picture: createPictureDefinition(),

    source: "catalog",
    sourceName: "Original discovery",

    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T11:00:00.000Z",

    paletteLocks: [true, false, true],

    ...overrides,
  });
}

async function makeBackup() {
  return JSON.parse(
    await serializeCollectionBackup([
      makeEntry(),
    ]),
  );
}

// === PORTABLE FORMAT ===

test("backup includes explicit format and version", async () => {
  const backup = await makeBackup();

  assert.equal(
    backup.format,
    COLLECTION_BACKUP_FORMAT,
  );

  assert.equal(
    backup.version,
    COLLECTION_BACKUP_VERSION,
  );
});

test("backup preserves complete collection record", async () => {
  const entry = makeEntry();

  const restored = parseCollectionBackup(
    await serializeCollectionBackup([entry]),
  );

  assert.deepEqual(restored, [entry]);
});

test("backup supports an empty collection", async () => {
  const restored = parseCollectionBackup(
    await serializeCollectionBackup([]),
  );

  assert.deepEqual(restored, []);
});

test("backup supports multiple independent creations", async () => {
  const entries = [
    makeEntry(),

    makeEntry({
      id: "creation-two",
    }),
  ];

  assert.deepEqual(
    parseCollectionBackup(
      await serializeCollectionBackup(entries),
    ),
    entries,
  );
});

test("backup preserves Unicode artwork names", async () => {
  const entry = makeEntry({
    name: "Étoile — 北極光",
  });

  const [restored] = parseCollectionBackup(
    await serializeCollectionBackup([entry]),
  );

  assert.equal(restored.name, entry.name);
});

// === MATHEMATICAL PRECISION ===

test("backup preserves deep magnification inputs", async () => {
  const entry = makeEntry({
    picture: createPictureDefinition({
      scale: 1e15,
      xCenter: -0.743643887037151,
      yCenter: 0.13182590420533,
    }),
  });

  const [restored] = parseCollectionBackup(
    await serializeCollectionBackup([entry]),
  );

  assert.deepEqual(
    restored.picture,
    entry.picture,
  );
});

test("backup preserves signed zero in nested picture inputs", async () => {
  const entry = makeEntry({
    picture: createPictureDefinition({
      yCenter: -0,
      theta: -0,
      mandColor: [-0, 0, 0],
    }),
  });

  const [restored] = parseCollectionBackup(
    await serializeCollectionBackup([entry]),
  );

  assert.ok(
    Object.is(restored.picture.yCenter, -0),
  );

  assert.ok(
    Object.is(restored.picture.theta, -0),
  );

  assert.ok(
    Object.is(restored.picture.mandColor[0], -0),
  );

  assert.ok(
    Object.is(restored.picture.mandColor[1], 0),
  );
});

// === BINARY THUMBNAILS ===

test("backup preserves binary thumbnail bytes", async () => {
  const bytes = Uint8Array.from(
    { length: 20000 },
    (_, index) => index % 256,
  );

  const entry = makeEntry({
    thumbnail: new Blob(
      [bytes],
      { type: "image/png" },
    ),
  });

  const [restored] = parseCollectionBackup(
    await serializeCollectionBackup([entry]),
  );

  assert.equal(
    restored.thumbnail.type,
    entry.thumbnail.type,
  );

  assert.deepEqual(
    new Uint8Array(
      await restored.thumbnail.arrayBuffer(),
    ),
    bytes,
  );
});

test("backup supports absent thumbnails", async () => {
  const [restored] = parseCollectionBackup(
    await serializeCollectionBackup([
      makeEntry(),
    ]),
  );

  assert.equal(restored.thumbnail, null);
});

test("backup rejects oversized thumbnails", async () => {
  const entry = makeEntry({
    thumbnail: new Blob(
      [
        new Uint8Array(
          MAX_THUMBNAIL_BYTES + 1,
        ),
      ],
      { type: "image/png" },
    ),
  });

  await assert.rejects(
    () => serializeCollectionBackup([entry]),
    RangeError,
  );
});

test("backup rejects unsupported thumbnail formats", async () => {
  const entry = makeEntry({
    thumbnail: new Blob(
      ["<svg/>"],
      { type: "image/svg+xml" },
    ),
  });

  await assert.rejects(
    () => serializeCollectionBackup([entry]),
    RangeError,
  );
});

test("backup rejects invalid thumbnail encoding", async () => {
  const backup = await makeBackup();

  backup.creations[0].thumbnail = {
    type: "image/png",
    base64: "%%%%",
  };

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    TypeError,
  );
});

// === IMPORT VALIDATION ===

test("backup rejects malformed JSON", () => {
  assert.throws(
    () => parseCollectionBackup("{invalid"),
    TypeError,
  );
});

test("backup rejects unrelated JSON documents", () => {
  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(
        createPictureDefinition(),
      ),
    ),
    TypeError,
  );
});

test("backup rejects unsupported format versions", async () => {
  const backup = await makeBackup();

  backup.version = 999;

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    RangeError,
  );
});

test("backup rejects missing collection identity", async () => {
  const backup = await makeBackup();

  delete backup.creations[0].id;

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    TypeError,
  );
});

test("backup rejects missing creation timestamp", async () => {
  const backup = await makeBackup();

  delete backup.creations[0].createdAt;

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    TypeError,
  );
});

test("backup rejects duplicate exported identities", async () => {
  const entry = makeEntry();

  await assert.rejects(
    () => serializeCollectionBackup([
      entry,
      entry,
    ]),
    RangeError,
  );
});

test("backup rejects duplicate imported identities", async () => {
  const backup = await makeBackup();

  backup.creations.push(
    structuredClone(
      backup.creations[0],
    ),
  );

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    RangeError,
  );
});

test("backup rejects an invalid picture among valid records", async () => {
  const backup = await makeBackup();

  const invalid = structuredClone(
    backup.creations[0],
  );

  invalid.id = "creation-two";
  invalid.picture.scale = 0;

  backup.creations.push(invalid);

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    RangeError,
  );
});

test("backup rejects unsafe numerical precision paths", async () => {
  const backup = await makeBackup();

  backup.creations[0].negativeZeroPaths = [
    ["__proto__", "polluted"],
  ];

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    TypeError,
  );

  assert.equal(
    Object.prototype.polluted,
    undefined,
  );
});

test("backup rejects negative zero paths targeting nonzero values", async () => {
  const backup = await makeBackup();

  backup.creations[0].negativeZeroPaths = [
    ["scale"],
  ];

  assert.throws(
    () => parseCollectionBackup(
      JSON.stringify(backup),
    ),
    TypeError,
  );
});