// ============================================================
// tests/catalog.test.js
// ============================================================
// WHAT: Verify the MandArt catalog model and catalog state.
//
// WHY: The discovery catalog provides access to existing
//      mathematical artwork and portable picture definitions.
//
// REQ: Preserve catalog metadata and artwork URLs.
// REQ: Preserve catalog entry ordering.
// REQ: Prevent unintended modification of catalog state.
// REQ: Preserve URLs across repeated state access.
// REQ: Support loading the catalog once during initialization.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import Catalog from "../models/Catalog.js";

import {
  getCatalogState,
  setCatalogState,
} from "../state/state-catalog.js";

// === Test Fixtures ===

function makeCatalog() {
  return [
    {
      name: "Red Discovery",
      mandart_url: "https://example.com/red.mandart",
      png_path: "images/red.png",
    },
    {
      name: "Blue Discovery",
      mandart_url: "https://example.com/blue.mandart",
      png_path: "images/blue.png",
    },
    {
      name: "Green Discovery",
      mandart_url: "https://example.com/green.mandart",
      png_path: "images/green.png",
    },
  ];
}

// WHY: Catalog state intentionally permits only one successful load.
//      Use independent module instances to isolate state tests.
//      No production reset function is required solely for testing.
async function createCatalogState(testId) {
  return import(
    `../state/state-catalog.js?test=${testId}`
  );
}

// === Catalog Model ===

test("Catalog provides expected defaults", () => {
  const item = new Catalog();

  assert.deepEqual(item.toJSON(), {
    name: "Unnamed Item",
    mandart_url: "",
    png_path: "",
  });
});

test("Catalog preserves supplied metadata", () => {
  const original = makeCatalog()[0];
  const item = new Catalog(original);

  assert.deepEqual(item.toJSON(), original);
});

test("Catalog preserves defaults for omitted properties", () => {
  const item = new Catalog({
    name: "Discovery",
  });

  assert.deepEqual(item.toJSON(), {
    name: "Discovery",
    mandart_url: "",
    png_path: "",
  });
});

test("Catalog encodes spaces in artwork URLs", () => {
  const item = new Catalog({
    mandart_url: "https://example.com/My Art.mandart",
  });

  assert.equal(
    item.mandart_url,
    "https://example.com/My%20Art.mandart",
  );
});

test("Catalog preserves thumbnail paths", () => {
  const item = new Catalog({
    png_path: "images/My Art.png",
  });

  assert.equal(item.png_path, "images/My Art.png");
});

test("Catalog preserves Unicode display names", () => {
  const item = new Catalog({
    name: "Étoile - 星",
  });

  assert.equal(item.name, "Étoile - 星");
});

test("Catalog instances do not modify supplied metadata", () => {
  const original = makeCatalog()[0];
  const expected = { ...original };

  const item = new Catalog(original);

  item.name = "Modified";

  assert.deepEqual(original, expected);
});

test("Catalog toJSON returns an independent object", () => {
  const item = new Catalog(makeCatalog()[0]);
  const json = item.toJSON();

  json.name = "Modified";

  assert.equal(item.name, "Red Discovery");
});

test("Catalog supports JSON serialization", () => {
  const original = makeCatalog()[0];
  const item = new Catalog(original);

  assert.deepEqual(
    JSON.parse(JSON.stringify(item)),
    original,
  );
});

// === Catalog State ===

test("catalog state is initially empty", () => {
  assert.deepEqual(getCatalogState(), []);
});

test("catalog state rejects nonarray inputs", async (t) => {
  t.mock.method(console, "error", () => {});

  const state = await createCatalogState("invalid-input");

  for (const value of [null, undefined, {}, 42, "catalog"]) {
    assert.equal(state.setCatalogState(value), false);
  }

  assert.deepEqual(state.getCatalogState(), []);
});

test("catalog state can load after an invalid attempt", async (t) => {
  t.mock.method(console, "error", () => {});

  const state = await createCatalogState("invalid-then-valid");

  assert.equal(state.setCatalogState(null), false);
  assert.equal(state.setCatalogState(makeCatalog()), true);
  assert.equal(state.getCatalogState().length, 3);
});

test("catalog state loads supplied entries", async () => {
  const state = await createCatalogState("load");

  assert.equal(state.setCatalogState(makeCatalog()), true);

  assert.deepEqual(
    state.getCatalogState().map((item) => item.toJSON()),
    makeCatalog(),
  );
});

test("catalog state returns Catalog instances", async () => {
  const state = await createCatalogState("instances");

  state.setCatalogState(makeCatalog());

  assert.ok(
    state.getCatalogState().every(
      (item) => item instanceof Catalog,
    ),
  );
});

test("catalog state preserves entry ordering", async () => {
  const state = await createCatalogState("ordering");

  state.setCatalogState(makeCatalog());

  assert.deepEqual(
    state.getCatalogState().map((item) => item.name),
    [
      "Red Discovery",
      "Blue Discovery",
      "Green Discovery",
    ],
  );
});

test("catalog state prevents duplicate loading", async (t) => {
  t.mock.method(console, "warn", () => {});

  const state = await createCatalogState("duplicate");

  assert.equal(state.setCatalogState(makeCatalog()), true);

  assert.equal(
    state.setCatalogState([
      {
        name: "Replacement",
        mandart_url: "replacement.mandart",
      },
    ]),
    false,
  );

  assert.equal(state.getCatalogState().length, 3);
  assert.equal(
    state.getCatalogState()[0].name,
    "Red Discovery",
  );
});

test("catalog state does not modify supplied entries", async () => {
  const state = await createCatalogState("input-integrity");

  const original = makeCatalog();
  const expected = structuredClone(original);

  state.setCatalogState(original);

  assert.deepEqual(original, expected);
});

test("catalog state is independent of the supplied array", async () => {
  const state = await createCatalogState("input-array");

  const original = makeCatalog();

  state.setCatalogState(original);

  original.pop();

  assert.equal(state.getCatalogState().length, 3);
});

test("catalog state is independent of supplied entry objects", async () => {
  const state = await createCatalogState("input-objects");

  const original = makeCatalog();

  state.setCatalogState(original);

  original[0].name = "Modified";
  original[0].mandart_url = "modified.mandart";

  assert.deepEqual(
    state.getCatalogState()[0].toJSON(),
    makeCatalog()[0],
  );
});

test("catalog state returns independent arrays", async () => {
  const state = await createCatalogState("output-arrays");

  state.setCatalogState(makeCatalog());

  const first = state.getCatalogState();
  const second = state.getCatalogState();

  assert.notEqual(first, second);

  first.pop();

  assert.equal(second.length, 3);
  assert.equal(state.getCatalogState().length, 3);
});

test("catalog state returns independent entry objects", async () => {
  const state = await createCatalogState("output-objects");

  state.setCatalogState(makeCatalog());

  const first = state.getCatalogState();
  const second = state.getCatalogState();

  assert.notEqual(first[0], second[0]);

  first[0].name = "Modified";

  assert.equal(second[0].name, "Red Discovery");
  assert.equal(
    state.getCatalogState()[0].name,
    "Red Discovery",
  );
});

// === URL Preservation Regression Tests ===

test("Catalog preserves already encoded artwork URLs", () => {
  const item = new Catalog({
    mandart_url: "https://example.com/My%20Art.mandart",
  });

  assert.equal(
    item.mandart_url,
    "https://example.com/My%20Art.mandart",
  );
});

test("copying a Catalog instance preserves its artwork URL", () => {
  const original = new Catalog({
    mandart_url: "https://example.com/My Art.mandart",
  });

  const copy = new Catalog(original);

  assert.equal(copy.mandart_url, original.mandart_url);
});

test("Catalog JSON round trips preserve encoded URLs", () => {
  const original = new Catalog({
    mandart_url: "https://example.com/My Art.mandart",
  });

  const restored = new Catalog(
    JSON.parse(JSON.stringify(original)),
  );

  assert.deepEqual(restored.toJSON(), original.toJSON());
});

test("catalog state preserves encoded artwork URLs", async () => {
  const state = await createCatalogState("encoded-url");

  state.setCatalogState([
    {
      name: "My Art",
      mandart_url: "https://example.com/My Art.mandart",
      png_path: "images/My Art.png",
    },
  ]);

  assert.equal(
    state.getCatalogState()[0].mandart_url,
    "https://example.com/My%20Art.mandart",
  );
});

test("repeated catalog access preserves artwork URLs", async () => {
  const state = await createCatalogState("repeated-access");

  const expected =
    "https://example.com/My%20Art.mandart";

  state.setCatalogState([
    {
      name: "My Art",
      mandart_url: expected,
    },
  ]);

  for (let i = 0; i < 5; i++) {
    assert.equal(
      state.getCatalogState()[0].mandart_url,
      expected,
    );
  }
});
