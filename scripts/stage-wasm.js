// ============================================================
// scripts/stage-wasm.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-28
//
// WHAT: Stage the installed MandArt WASM engine for browser use.
//
// WHY: Use the published, versioned computational engine.
// WHY: Avoid manually copying WebAssembly distribution files.
// WHY: Support native browser ES modules without a bundler.
//
// REQ: Install dependencies using npm ci or npm install.
// REQ: Installed engine version MUST match package.json.
//
// OBS: Works on Windows, macOS, Linux, and GitHub Actions.
// OBS: Does not compile Rust or WebAssembly.
// OBS: Does not modify unrelated files in public/pkg/.
// OBS: Generated files should not be committed.
//
// RUN: npm run stage:wasm
// ============================================================

import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ============================================================
// === A) CONFIGURE: Package identity and paths ===
// ============================================================

const PACKAGE_NAME = "@denisecase/mandart-wasm";

// WHY: Resolve paths relative to this script rather than
//      relying on the current working directory.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const SOURCE_DIR = join(ROOT, "node_modules", PACKAGE_NAME);
const TARGET_DIR = join(ROOT, "public", "pkg");

// WHY: Explicitly identify the files required for browser
//      execution and distribution attribution.
const FILES = [
  "mandart_wasm.js",
  "mandart_wasm_bg.wasm",
  "mandart_wasm.d.ts",
  "mandart_wasm_bg.wasm.d.ts",
  "package.json",
  "LICENSE",
  "NOTICE",
  "CITATION.cff",
];

// ============================================================
// === B) VERIFY: Installed package identity and version ===
// ============================================================

const appMetadata = JSON.parse(
  await readFile(join(ROOT, "package.json"), "utf8"),
);

const engineMetadata = JSON.parse(
  await readFile(join(SOURCE_DIR, "package.json"), "utf8"),
);

const expectedVersion = appMetadata.dependencies?.[PACKAGE_NAME];

assert.ok(expectedVersion, `Missing dependency: ${PACKAGE_NAME}`);

assert.equal(engineMetadata.name, PACKAGE_NAME);
assert.equal(engineMetadata.version, expectedVersion);
assert.equal(engineMetadata.license, "Apache-2.0");

// WHY: Validate every source file before copying anything.
for (const file of FILES) {
  const info = await stat(join(SOURCE_DIR, file));

  assert.ok(
    info.isFile() && info.size > 0,
    `Missing or empty package file: ${file}`,
  );
}

console.log(`PASS: ${PACKAGE_NAME}@${engineMetadata.version}`);

// ============================================================
// === C) STAGE: Copy verified distribution files ===
// ============================================================

await mkdir(TARGET_DIR, { recursive: true });

for (const file of FILES) {
  await copyFile(
    join(SOURCE_DIR, file),
    join(TARGET_DIR, file),
  );

  console.log(`Staged: public/pkg/${file}`);
}

// ============================================================
// === COMPLETE ===
// ============================================================

console.log(
  `MandArt WASM ${engineMetadata.version} is ready for browser use.`,
);
