// ============================================================
// e2e/helpers/artwork.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Shared browser test fixtures and artwork assertions.
//
// WHY: Verify actual rendered artwork rather than canvas presence.
// WHY: Keep browser regression tests independent of remote
//      discovery service availability.
//
// REQ: Use the actual WASM engine and rendering pipeline.
// REQ: Do not replace the computational engine with a mock.
//
// OBS: Small deterministic picture definitions keep tests fast.
// OBS: Canvas fingerprints detect changes in rendered pixels.
// OBS: Historical artwork verification is a separate concern.
// ============================================================

import { expect } from "@playwright/test";

// ============================================================
// === A) CONFIGURE: Discovery service URLs ===
// ============================================================

export const DISCOVERIES_URL =
  "https://raw.githubusercontent.com/denisecase/MandArt-Discoveries/main";

export const DEFAULT_ARTWORK_URL = `${DISCOVERIES_URL}/brucehjohnson/Examplesstashed/Bhj1.mandart`;

export const CATALOG_URL = `${DISCOVERIES_URL}/generated/catalog/catalog.json`;

// ============================================================
// === B) DEFINE: Deterministic picture fixtures ===
// ============================================================

/**
 * Create a small, valid MandArt picture definition.
 *
 * WHY: Exercise actual mathematical computation without the
 *      expense of rendering full-size historical discoveries
 *      for every browser test.
 */
export function createPictureDefinition(overrides = {}) {
  return {
    id: "e2e-test-artwork",
    imageWidth: 240,
    imageHeight: 200,
    xCenter: -0.75,
    yCenter: 0,
    scale: 90,
    theta: 0,
    iterationsMax: 300,
    rSqLimit: 400,
    mandPowerReal: 2,
    dFIterMin: 0,
    nBlocks: 30,
    spacingColorFar: 5,
    spacingColorNear: 15,
    yY: 0,
    nImage: 0,
    leftNumber: 1,
    mandColor: [0, 0, 0],

    huesOptimizedForPrinter: [],
    huesEstimatedPrintPreview: [],

    hues: [
      createHue(1, 0, 255, 0),
      createHue(2, 255, 255, 0),
      createHue(3, 255, 0, 0),
      createHue(4, 255, 0, 255),
      createHue(5, 0, 0, 255),
      createHue(6, 0, 255, 255),
    ],

    ...overrides,
  };
}

function createHue(num, r, g, b) {
  return {
    id: `e2e-hue-${num}`,
    num,
    r,
    g,
    b,
    color: {
      red: r / 255,
      green: g / 255,
      blue: b / 255,
    },
  };
}

// ============================================================
// === C) CONFIGURE: Deterministic browser startup ===
// ============================================================

/**
 * Supply controlled discovery data while preserving the
 * application's actual loading and rendering behavior.
 */
export async function prepareArtwork(
  page,
  picture = createPictureDefinition(),
) {
  await page.route(DEFAULT_ARTWORK_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify(picture),
    });
  });

  return picture;
}

/**
 * Open the application and wait for the first valid artwork.
 */
export async function openArtwork(page, picture) {
  const definition = await prepareArtwork(page, picture);

  await page.goto("/");

  await waitForArtwork(page, {
    width: definition.imageWidth,
    height: definition.imageHeight,
  });

  return definition;
}

// ============================================================
// === D) INSPECT: Rendered artwork ===
// ============================================================

/**
 * Inspect actual canvas dimensions and RGBA pixel data.
 *
 * OBS: The fingerprint is intended for regression comparisons,
 *      not cryptographic verification.
 */
export async function getArtworkSnapshot(page) {
  return await page.locator("#canvas").evaluate((canvas) => {
    const width = canvas.width;
    const height = canvas.height;
    const context = canvas.getContext("2d");

    const pixels = context.getImageData(0, 0, width, height).data;

    let hash = 2166136261;
    let opaquePixels = 0;
    let blackPixels = 0;
    let coloredPixels = 0;

    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const a = pixels[i + 3];

      if (a === 255) {
        opaquePixels += 1;
      }

      if (r === 0 && g === 0 && b === 0 && a === 255) {
        blackPixels += 1;
      }

      if ((r !== g || g !== b) && a === 255) {
        coloredPixels += 1;
      }

      for (let channel = 0; channel < 4; channel += 1) {
        hash = Math.imul(hash ^ pixels[i + channel], 16777619);
      }
    }

    return {
      width,
      height,
      opaquePixels,
      blackPixels,
      coloredPixels,
      fingerprint: (hash >>> 0).toString(16),
    };
  });
}

// ============================================================
// === E) VERIFY: Completed artwork rendering ===
// ============================================================

/**
 * Wait for a valid, fully rendered image.
 *
 * WHY: Artwork generation is asynchronous.
 * REQ: Do not use arbitrary sleep durations.
 */
export async function waitForArtwork(
  page,
  { width, height, previousFingerprint } = {},
) {
  await expect(page.locator("#canvas")).toBeVisible();

  await expect
    .poll(async () => {
      const snapshot = await getArtworkSnapshot(page);

      const busy = await page
        .locator("#canvasContainer")
        .getAttribute("aria-busy");

      return {
        idle: busy === "false",
        widthMatches: width === undefined || snapshot.width === width,
        heightMatches: height === undefined || snapshot.height === height,
        fullyOpaque: snapshot.opaquePixels === snapshot.width * snapshot.height,
        hasColoredPixels: snapshot.coloredPixels > 0,
        artworkChanged:
          previousFingerprint === undefined ||
          snapshot.fingerprint !== previousFingerprint,
      };
    })
    .toEqual({
      idle: true,
      widthMatches: true,
      heightMatches: true,
      fullyOpaque: true,
      hasColoredPixels: true,
      artworkChanged: true,
    });

  return await getArtworkSnapshot(page);
}

// ============================================================
// === F) OBSERVE: Browser errors ===
// ============================================================

export function observeBrowserErrors(page) {
  const errors = [];

  page.on("pageerror", (error) => {
    errors.push(error.message);
  });

  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  return errors;
}
