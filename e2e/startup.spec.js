// ============================================================
// e2e/startup.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-12-15
//
// WHAT: Verify application initialization and artwork rendering.
//
// WHY: Detect integration failures that isolated unit tests
//      cannot identify.
//
// REQ: The application MUST display actual artwork.
// REQ: Color MUST be the initial editing workspace.
// REQ: Reloading MUST restore a usable application.
// ============================================================

import { test, expect } from "@playwright/test";

import {
  CATALOG_URL,
  openArtwork,
  waitForArtwork,
  observeBrowserErrors,
} from "./helpers/artwork.js";

test("application initializes without JavaScript errors", async ({ page }) => {
  const errors = observeBrowserErrors(page);

  await openArtwork(page);

  await expect(page).toHaveTitle("MandArt");

  await expect(page.locator("#appTitle")).toHaveText("MandArt");

  expect(errors).toEqual([]);
});

test("default artwork renders actual opaque colored pixels", async ({
  page,
}) => {
  const picture = await openArtwork(page);

  const artwork = await waitForArtwork(page);

  expect(artwork.width).toBe(picture.imageWidth);
  expect(artwork.height).toBe(picture.imageHeight);

  expect(artwork.opaquePixels).toBe(picture.imageWidth * picture.imageHeight);

  expect(artwork.blackPixels).toBeGreaterThan(0);
  expect(artwork.coloredPixels).toBeGreaterThan(0);
});

test("Color is the default creative workspace", async ({ page }) => {
  await openArtwork(page);

  await expect(page.locator("#workspaceColor")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await expect(page.locator("#colorEditor")).toBeVisible();
  await expect(page.locator("#exploreEditor")).toBeHidden();
  await expect(page.locator("#collectionEditor")).toBeHidden();

  await expect(page.locator("#colorSurpriseBtn")).toBeEnabled();

  await expect(page.locator("#restoreOriginalColorsBtn")).toBeEnabled();
});

test("initial artwork does not depend on Gallery loading", async ({ page }) => {
  const pendingCatalogRoutes = [];

  // Hold catalog requests without returning discovery data.
  await page.route(CATALOG_URL, (route) => {
    pendingCatalogRoutes.push(route);
  });

  try {
    const picture = await openArtwork(page);
    const artwork = await waitForArtwork(page);

    expect(artwork.width).toBe(picture.imageWidth);
    expect(artwork.height).toBe(picture.imageHeight);

    expect(artwork.opaquePixels).toBe(picture.imageWidth * picture.imageHeight);

    expect(artwork.blackPixels).toBeGreaterThan(0);
    expect(artwork.coloredPixels).toBeGreaterThan(0);

    // Background preloading is permitted and expected.
    await expect.poll(() => pendingCatalogRoutes.length).toBeGreaterThan(0);
  } finally {
    // Release intercepted requests even if verification fails.
    await Promise.all(pendingCatalogRoutes.map((route) => route.abort()));
  }
});

test("reloading produces the same initial artwork", async ({ page }) => {
  await openArtwork(page);

  const before = await waitForArtwork(page);

  await page.reload();

  const after = await waitForArtwork(page, {
    width: before.width,
    height: before.height,
  });

  expect(after).toEqual(before);
});
