// ============================================================
// tests/wasm-numerical-agreement.test.js
// ============================================================
// Updated: 2026-11-28
//
// WHAT: Compare published WebAssembly computational results
//       against native Rust reference images.
//
// WHY: Verify numerical agreement across compilation targets.
// WHY: Verify the actual independently distributed npm package.
// WHY: Detect differences in mathematical computation,
//      artistic interpretation, and image representation.
//
// REQ: Use the installed MandArt WASM npm package.
// REQ: Use the native reference results distributed with it.
// REQ: Preserve fixture identity and picture definitions.
// REQ: Verify package, runtime, and reference versions.
// REQ: Verify dimensions and row-major RGBA representation.
// REQ: Require exact component-by-component agreement.
// REQ: Report discrepancies without modifying reference results.
//
// OBS: Does not require a browser, Rust compiler, or wasm-pack.
// OBS: Does not use mocked computational results.
// OBS: Does not duplicate mathematical or artistic algorithms.
// OBS: Clears the geometry cache before each fixture.
// OBS: Tests final RGBA image agreement, not intermediate
//      floating-point iteration values.
//
// RUN: node --test tests/wasm-numerical-agreement.test.js
// RUN: npm test
// ============================================================

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { before, test } from "node:test";

import initWasm, {
  api_clear_grid_cache,
  api_get_image_from_inputs,
  api_get_inputs_from_picdef_string,
  api_get_version,
} from "@denisecase/mandart-wasm";

// ============================================================
// === SECTION: CONFIGURATION ===
// ============================================================

const PACKAGE_NAME = "@denisecase/mandart-wasm";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

// WHY: Resolve the actual installed npm package location.
const PACKAGE_DIR = dirname(
  fileURLToPath(import.meta.resolve(PACKAGE_NAME)),
);

const WASM_PATH = join(
  PACKAGE_DIR,
  "mandart_wasm_bg.wasm",
);

const REFERENCE_PATH = join(
  PACKAGE_DIR,
  "verification",
  "numerical-agreement.json",
);

const SCHEMA_VERSION = 1;
const COMPONENTS_PER_PIXEL = 4;
const CHANNEL_NAMES = ["R", "G", "B", "A"];

// WHY: Report representative discrepancies without producing
//      excessively large test failure messages.
const MAX_REPORTED_DIFFERENCES = 10;

// ============================================================
// === SECTION: LOAD REFERENCE EVIDENCE ===
// ============================================================

const appMetadata = JSON.parse(
  await readFile(join(ROOT, "package.json"), "utf8"),
);

const packageMetadata = JSON.parse(
  await readFile(join(PACKAGE_DIR, "package.json"), "utf8"),
);

const reference = JSON.parse(
  await readFile(REFERENCE_PATH, "utf8"),
);

// WHY: Reject missing fixtures before registering tests.
//      An empty fixture collection must not silently pass.
assert.ok(Array.isArray(reference.fixtures));
assert.ok(reference.fixtures.length > 0);

// ============================================================
// === SECTION: INITIALIZE ACTUAL WASM ENGINE ===
// ============================================================

before(async () => {
  // WHY: Node.js cannot use browser fetch to load a local
  //      file URL. Initialize WASM directly from its bytes.
  const wasmBytes = await readFile(WASM_PATH);

  await initWasm({
    module_or_path: wasmBytes,
  });
});

// ============================================================
// === SECTION: VERIFICATION HELPERS ===
// ============================================================

/**
 * Verify the structure of an RGBA image.
 *
 * REQ: Preserve positive integer dimensions.
 * REQ: Provide exactly four components per pixel.
 * REQ: Each component must be an integer from 0 through 255.
 * REQ: Current MandArt images must be fully opaque.
 *
 * @param {object} image Image containing width, height, and data.
 * @param {string} label Diagnostic description.
 */
function assertRgbaImage(image, label) {
  assert.ok(image, `${label}: missing image`);

  assert.ok(
    Number.isSafeInteger(image.width) && image.width > 0,
    `${label}: invalid width`,
  );

  assert.ok(
    Number.isSafeInteger(image.height) && image.height > 0,
    `${label}: invalid height`,
  );

  assert.ok(
    Array.isArray(image.data) || ArrayBuffer.isView(image.data),
    `${label}: expected an array or typed array`,
  );

  const expectedLength =
    image.width * image.height * COMPONENTS_PER_PIXEL;

  assert.ok(
    Number.isSafeInteger(expectedLength),
    `${label}: invalid RGBA component count`,
  );

  assert.equal(
    image.data.length,
    expectedLength,
    `${label}: incorrect RGBA component count`,
  );

  // WHY: Validate values before any conversion to byte arrays.
  //      Conversion could conceal invalid or fractional values.

  for (let index = 0; index < image.data.length; index++) {
    const value = image.data[index];

    assert.ok(
      Number.isInteger(value) && value >= 0 && value <= 255,
      `${label}: invalid RGBA component at index ${index}: ${value}`,
    );

    if (index % COMPONENTS_PER_PIXEL === 3) {
      assert.equal(
        value,
        255,
        `${label}: unexpected alpha component at index ${index}`,
      );
    }
  }
}

/**
 * Compare two validated RGBA images.
 *
 * WHY: Quantify differences rather than relying only on
 *      array equality or visual inspection.
 * REQ: Preserve row-major pixel coordinates.
 * REQ: Do not apply a numerical tolerance.
 *
 * @param {object} expected Native Rust reference image.
 * @param {object} actual WebAssembly-generated image.
 * @returns {object} Numerical discrepancy summary.
 */
function compareRgbaImages(expected, actual) {
  let differingComponents = 0;
  let differingPixels = 0;
  let maximumAbsoluteDifference = 0;
  let totalAbsoluteDifference = 0;

  const firstDifferences = [];

  for (
    let pixelIndex = 0;
    pixelIndex < expected.width * expected.height;
    pixelIndex++
  ) {
    let pixelDiffers = false;

    const offset = pixelIndex * COMPONENTS_PER_PIXEL;

    for (
      let channel = 0;
      channel < COMPONENTS_PER_PIXEL;
      channel++
    ) {
      const index = offset + channel;

      const expectedValue = expected.data[index];
      const actualValue = actual.data[index];

      const difference = Math.abs(
        expectedValue - actualValue,
      );

      if (difference === 0) {
        continue;
      }

      pixelDiffers = true;
      differingComponents++;

      totalAbsoluteDifference += difference;

      maximumAbsoluteDifference = Math.max(
        maximumAbsoluteDifference,
        difference,
      );

      if (
        firstDifferences.length < MAX_REPORTED_DIFFERENCES
      ) {
        firstDifferences.push({
          x: pixelIndex % expected.width,
          y: Math.floor(pixelIndex / expected.width),
          channel: CHANNEL_NAMES[channel],
          expected: expectedValue,
          actual: actualValue,
          absoluteDifference: difference,
        });
      }
    }

    if (pixelDiffers) {
      differingPixels++;
    }
  }

  return {
    totalPixels: expected.width * expected.height,
    totalComponents: expected.data.length,
    differingPixels,
    differingComponents,
    maximumAbsoluteDifference,
    meanAbsoluteDifference:
      totalAbsoluteDifference / expected.data.length,
    firstDifferences,
  };
}

// ============================================================
// === SECTION: DISTRIBUTION AND REFERENCE IDENTITY ===
// ============================================================

test("WASM numerical agreement: package identity and version", () => {
  const expectedVersion =
    appMetadata.dependencies?.[PACKAGE_NAME];

  assert.ok(
    expectedVersion,
    `Missing dependency: ${PACKAGE_NAME}`,
  );

  assert.equal(packageMetadata.name, PACKAGE_NAME);
  assert.equal(packageMetadata.version, expectedVersion);
  assert.equal(packageMetadata.license, "Apache-2.0");

  // WHY: Verify the version compiled into the WASM binary,
  //      not just the accompanying npm package metadata.
  assert.equal(
    api_get_version(),
    `mandart-wasm v${packageMetadata.version}`,
  );

  assert.equal(
    reference.engine_version,
    packageMetadata.version,
  );
});

test("WASM numerical agreement: reference document metadata", () => {
  assert.equal(reference.schema_version, SCHEMA_VERSION);

  assert.equal(
    reference.generator,
    "generate_reference_images",
  );

  assert.equal(reference.pixel_format, "RGBA8");
  assert.equal(reference.pixel_order, "row-major");

  assert.ok(
    typeof reference.reference_target === "string" &&
      reference.reference_target.trim().length > 0,
    "Missing native reference target",
  );

  assert.ok(reference.fixtures.length > 0);
});

test("WASM numerical agreement: fixture identities", () => {
  const seenIds = new Set();

  for (const fixture of reference.fixtures) {
    assert.ok(
      typeof fixture.id === "string" &&
        fixture.id.trim().length > 0,
      "Missing fixture identifier",
    );

    assert.ok(
      !seenIds.has(fixture.id),
      `Duplicate fixture identifier: ${fixture.id}`,
    );

    seenIds.add(fixture.id);

    assert.ok(
      typeof fixture.description === "string" &&
        fixture.description.trim().length > 0,
      `${fixture.id}: missing description`,
    );

    assert.ok(
      fixture.picture_definition &&
        typeof fixture.picture_definition === "object" &&
        !Array.isArray(fixture.picture_definition),
      `${fixture.id}: missing picture definition`,
    );

    assertRgbaImage(
      fixture.expected,
      `${fixture.id}: native reference`,
    );
  }
});

// ============================================================
// === SECTION: CROSS-TARGET NUMERICAL AGREEMENT ===
// ============================================================

// WHY: Register one independent test per published fixture.
//      A failing fixture must not conceal results from others.

for (const fixture of reference.fixtures) {
  test(`WASM numerical agreement: ${fixture.id}`, () => {
    const expected = fixture.expected;

    // A) Verify native reference representation.

    assertRgbaImage(
      expected,
      `${fixture.id}: native reference`,
    );

    assert.equal(
      expected.width,
      fixture.picture_definition.imageWidth,
      `${fixture.id}: reference width`,
    );

    assert.equal(
      expected.height,
      fixture.picture_definition.imageHeight,
      `${fixture.id}: reference height`,
    );

    // B) Clear cached geometry before independent computation.

    api_clear_grid_cache();

    try {
      // C) Parse the complete original picture definition.
      // WHY: Exercise the actual shared parser rather than
      //      manually reconstructing shape and color inputs.

      const inputs = api_get_inputs_from_picdef_string(
        JSON.stringify(fixture.picture_definition),
      );

      assert.ok(
        Array.isArray(inputs) && inputs.length === 2,
        `${fixture.id}: expected shape and color inputs`,
      );

      const [shapeInputs, colorInputs] = inputs;

      assert.equal(
        shapeInputs.image_width,
        expected.width,
        `${fixture.id}: parsed image width`,
      );

      assert.equal(
        shapeInputs.image_height,
        expected.height,
        `${fixture.id}: parsed image height`,
      );

      // D) Execute the actual WebAssembly computational engine.

      const actual = api_get_image_from_inputs(
        shapeInputs,
        colorInputs,
      );

      // E) Verify image representation.

      assertRgbaImage(
        actual,
        `${fixture.id}: WASM result`,
      );

      assert.equal(
        actual.width,
        expected.width,
        `${fixture.id}: WASM image width`,
      );

      assert.equal(
        actual.height,
        expected.height,
        `${fixture.id}: WASM image height`,
      );

      // F) Compare every RGBA component.

      const comparison = compareRgbaImages(
        expected,
        actual,
      );

      // REQ: Exact numerical agreement.
      // OBS: Differences are evidence to investigate,
      //      not grounds for silently relaxing the test.

      assert.equal(
        comparison.differingComponents,
        0,
        [
          `${fixture.id}: native/WASM numerical disagreement`,
          `Description: ${fixture.description}`,
          `Engine version: ${reference.engine_version}`,
          `Native target: ${reference.reference_target}`,
          `Image dimensions: ${expected.width}x${expected.height}`,
          `Differing pixels: ${comparison.differingPixels}/${comparison.totalPixels}`,
          `Differing components: ${comparison.differingComponents}/${comparison.totalComponents}`,
          `Maximum absolute difference: ${comparison.maximumAbsoluteDifference}`,
          `Mean absolute difference: ${comparison.meanAbsoluteDifference}`,
          "First differences:",
          JSON.stringify(comparison.firstDifferences, null, 2),
        ].join("\n"),
      );
    } finally {
      // WHY: Preserve test independence even after a failure.
      api_clear_grid_cache();
    }
  });
}
