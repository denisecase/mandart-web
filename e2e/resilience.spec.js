// ============================================================
// e2e/resilience.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify application behavior during external failures.
//
// WHY: Discovery availability must not unnecessarily prevent
//      visitors from coloring already loaded artwork.
//
// REQ: A failed Gallery request MUST preserve current artwork.
// REQ: A failed Gallery request MUST remain retryable.
// REQ: Missing thumbnails MUST NOT prevent artwork selection.
// ============================================================

import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import {
  CATALOG_URL,
  DISCOVERIES_URL,
  openArtwork,
  getArtworkSnapshot,
  waitForArtwork,
} from "./helpers/artwork.js";

const catalogFixture = JSON.parse(
  await readFile(
    new URL(
      "../tests/fixtures/discovery-catalog.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

test("Gallery failure preserves the current artwork", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  await page.route(CATALOG_URL, async (route) => {
    await route.fulfill({
      status: 503,
      body: "Service unavailable",
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
    });
  });

  await page.locator("#openCatalogBtn").click();

  await expect(
    page.locator("#galleryCatalogStatus"),
  ).toHaveText("Discoveries could not be loaded.");

  await page.locator("#catalogCloseBtn").click();

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);

  // REQ: Artistic editing remains available.
  await page.locator("#mandColorPicker").fill("#ff0000");

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });
});

test("Gallery can recover from a failed request", async ({
  page,
}) => {
  await openArtwork(page);

  let requests = 0;

  await page.route(CATALOG_URL, async (route) => {
    requests += 1;

    if (requests === 1) {
      await route.fulfill({
        status: 503,
        body: "Service unavailable",
        headers: {
          "Access-Control-Allow-Origin": "*",
        },
      });

      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      body: JSON.stringify(catalogFixture),
    });
  });

  await page.locator("#openCatalogBtn").click();

  await expect(
    page.locator("#galleryCatalogStatus"),
  ).toHaveText("Discoveries could not be loaded.");

  await page.locator("#catalogCloseBtn").click();

  await page.locator("#openCatalogBtn").click();

  await expect.poll(async () => {
    return await page.locator(".mandart-item").count();
  }).toBeGreaterThan(0);

  expect(requests).toBeGreaterThanOrEqual(2);
});

test("missing thumbnails leave discoveries accessible", async ({
  page,
}) => {
  await openArtwork(page);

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

  await page.route(
    (url) =>
      url.href.startsWith(DISCOVERIES_URL) &&
      /\.(png|jpe?g)$/i.test(url.pathname),
    async (route) => {
      await route.fulfill({
        status: 404,
        body: "Image unavailable",
      });
    },
  );

  await page.locator("#openCatalogBtn").click();

  const cards = page.locator(".mandart-item");

  await expect.poll(async () => {
    return await cards.count();
  }).toBeGreaterThan(0);

  const cardWithImage = cards.filter({
    has: page.locator("img"),
  }).first();

  await expect(cardWithImage).toBeVisible();
  await cardWithImage.scrollIntoViewIfNeeded();

  await expect(
    cardWithImage.locator(".gallery-preview-placeholder"),
  ).toBeVisible();

  await expect(cardWithImage).toBeEnabled();
});
