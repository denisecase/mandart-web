// ============================================================
// e2e/gallery.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify discovery browsing and artwork selection.
//
// WHY: Gallery is the primary entry point for discovering
//      existing mathematical artwork.
//
// REQ: Missing thumbnails MUST NOT prevent discovery selection.
// REQ: Filtering MUST NOT modify the current artwork.
// REQ: Selecting a discovery MUST load its mathematical definition.
//
// OBS: Reuses the existing advanced catalog test fixture.
// ============================================================

import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import {
  CATALOG_URL,
  createPictureDefinition,
  openArtwork,
  waitForArtwork,
  getArtworkSnapshot,
} from "./helpers/artwork.js";

// ============================================================
// === A) CONFIGURE: Catalog fixture ===
// ============================================================

const catalogFixture = JSON.parse(
  await readFile(
    new URL(
      "../tests/fixtures/discovery-catalog.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

async function prepareGallery(page) {
  await page.route(CATALOG_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify(catalogFixture),
    });
  });
}

async function openGallery(page) {
  await prepareGallery(page);
  await openArtwork(page);

  await page.locator("#openCatalogBtn").click();

  await expect(page.locator("#catalogModal")).toBeVisible();

  await expect.poll(async () => {
    return await page.locator(".mandart-item").count();
  }).toBeGreaterThan(0);
}

// ============================================================
// === B) VERIFY: Gallery behavior ===
// ============================================================

test("Gallery loads selectable discoveries", async ({
  page,
}) => {
  await openGallery(page);

  await expect(
    page.locator("#galleryCatalogStatus"),
  ).toContainText("discoveries");

  await expect(
    page.locator("#gallerySurpriseBtn"),
  ).toBeEnabled();

  await expect(
    page.locator(".mandart-item").first(),
  ).toBeVisible();
});

test("Gallery filtering preserves the current artwork", async ({
  page,
}) => {
  await openGallery(page);

  const before = await getArtworkSnapshot(page);

  await page.locator("#gallerySearchInput").fill(
    "nonexistent-e2e-discovery-12345",
  );

  await expect(
    page.locator(".mandart-item"),
  ).toHaveCount(0);

  await expect(
    page.locator("#mandartList"),
  ).toContainText("No discoveries match your filters.");

  await expect(
    page.locator("#gallerySurpriseBtn"),
  ).toBeDisabled();

  await page.locator("#galleryClearFiltersBtn").click();

  await expect.poll(async () => {
    return await page.locator(".mandart-item").count();
  }).toBeGreaterThan(0);

  const after = await getArtworkSnapshot(page);

  expect(after).toEqual(before);
});

test("selecting a discovery renders a different artwork", async ({
  page,
}) => {
  await openGallery(page);

  const before = await getArtworkSnapshot(page);

  const card = page.locator(".mandart-item").first();
  const url = await card.getAttribute("data-url");

  expect(url).toBeTruthy();

  const selected = createPictureDefinition({
    id: "e2e-selected-discovery",
    imageWidth: 260,
    imageHeight: 180,
    scale: 110,
    xCenter: -0.65,
  });

  // WHY: Preserve actual Gallery selection and computation
  //      while controlling the remotely supplied definition.
  await page.route(url, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify(selected),
    });
  });

  await card.click();

  await expect(
    page.locator("#catalogModal"),
  ).toBeHidden();

  const after = await waitForArtwork(page, {
    width: selected.imageWidth,
    height: selected.imageHeight,
    previousFingerprint: before.fingerprint,
  });

  expect(after.fingerprint).not.toBe(before.fingerprint);

  await page.locator("#workspaceExplore").click();

  await expect(
    page.locator("#siteCenterX"),
  ).toHaveValue(String(selected.xCenter));
});

// ============================================================
// === C) VERIFY: Interior color format compatibility ===
// ============================================================

for (const [format, mandColor] of [
  ["array", [25, 100, 200]],
  [
    "hue-shaped object",
    {
      id: "interior",
      num: 0,
      r: 25,
      g: 100,
      b: 200,
      color: {
        red: 25 / 255,
        green: 100 / 255,
        blue: 200 / 255,
      },
    },
  ],
]) {
  test(`Gallery loads ${format} interior color`, async ({ page }) => {
    await openGallery(page);

    const before = await getArtworkSnapshot(page);
    const card = page.locator(".mandart-item").first();
    const url = await card.getAttribute("data-url");

    expect(url).toBeTruthy();

    const selected = createPictureDefinition({
      id: "e2e-interior-color",
      imageWidth: 260,
      imageHeight: 180,
      mandColor,
    });

    await page.route(url, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          "Access-Control-Allow-Origin": "*",
        },
        body: JSON.stringify(selected),
      });
    });

    await card.click();

    await expect(page.locator("#catalogModal")).toBeHidden();

    const after = await waitForArtwork(page, {
      width: selected.imageWidth,
      height: selected.imageHeight,
      previousFingerprint: before.fingerprint,
    });

    expect(after.fingerprint).not.toBe(before.fingerprint);
  });
}
