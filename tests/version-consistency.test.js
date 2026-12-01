// ============================================================
// tests/version-consistency.test.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify application and engine version consistency.
// WHY: Prevent stale cache identifiers and inaccurate release metadata.
// REQ: package.json is the authoritative version declaration.
// ============================================================

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const metadata = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

const serviceWorker = readFileSync(
  new URL("../service-worker.js", import.meta.url),
  "utf8",
);

const html = readFileSync(
  new URL("../index.html", import.meta.url),
  "utf8",
);

test("service worker cache version matches application version", () => {
  const match = serviceWorker.match(
    /const CACHE_VERSION = ['"]([^'"]+)['"]/,
  );

  assert.ok(match, "Missing service worker cache version");
  assert.equal(match[1], metadata.version);
});

test("footer displays current application and engine versions", () => {
  const engineVersion = metadata.dependencies["@denisecase/mandart-wasm"];

  assert.ok(
    html.includes(`Web ${metadata.version} · Engine ${engineVersion}`),
    "Update the application footer versions in index.html",
  );
});
