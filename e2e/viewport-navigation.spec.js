// ============================================================
// e2e/viewport-navigation.spec.js
// ============================================================
//
// WHAT: Verify direct mathematical viewport navigation.
//
// REQ: Enable canvas navigation only in Explore.
// REQ: Preserve state during transient movement.
// REQ: Convert displayed displacement to mathematical coordinates.
// REQ: Support cancellation.
// REQ: Preserve artistic inputs and magnification.
// REQ: Clear preview transformations after rendering.
// ============================================================

import { test, expect } from "@playwright/test";

import {
  openArtwork,
  waitForArtwork,
  getArtworkSnapshot,
} from "./helpers/artwork.js";

async function openExplore(page) {
  const picture = await openArtwork(page);

  await page.locator("#workspaceExplore").click();

  await expect(
    page.locator("#canvas"),
  ).toHaveClass(/viewport-navigation-enabled/);

  return picture;
}

async function readCenter(page) {
  return {
    x: Number(
      await page.locator("#siteCenterX").inputValue(),
    ),

    y: Number(
      await page.locator("#siteCenterY").inputValue(),
    ),
  };
}

async function readPalette(page) {
  return page
    .locator("#hueList .color-picker")
    .evaluateAll(
      (inputs) => inputs.map((input) => input.value),
    );
}

async function beginDrag(page, delta) {
  const canvas = page.locator("#canvas");

  await canvas.scrollIntoViewIfNeeded();

  const bounds = await canvas.boundingBox();

  expect(bounds).not.toBeNull();

  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();

  await page.mouse.move(
    x + delta.x,
    y + delta.y,
    { steps: 12 },
  );

  return bounds;
}

// === DIRECT MATHEMATICAL PANNING ===

test("canvas drag commits mathematical center on release", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const palette = await readPalette(page);

  const delta = { x: 40, y: 30 };

  const bounds = await beginDrag(page, delta);

  await expect(
    page.locator("#canvas"),
  ).toHaveClass(/viewport-panning/);

  // REQ: No mathematical update while dragging.
  expect(await readCenter(page)).toEqual(center);

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);

  await page.mouse.up();

  const expectedX =
    center.x -
    delta.x * picture.imageWidth /
    bounds.width /
    picture.scale;

  const expectedY =
    center.y +
    delta.y * picture.imageHeight /
    bounds.height /
    picture.scale;

  await expect.poll(async () =>
    (await readCenter(page)).x,
  ).toBeCloseTo(expectedX, 12);

  await expect.poll(async () =>
    (await readCenter(page)).y,
  ).toBeCloseTo(expectedY, 12);

  const moved = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(moved.width).toBe(original.width);
  expect(moved.height).toBe(original.height);

  expect(await readPalette(page)).toEqual(palette);

  await expect(
    page.locator("#siteScale"),
  ).toHaveValue(String(picture.scale));

  await expect(
    page.locator("#canvas"),
  ).not.toHaveClass(/viewport-panning/);

  await expect(
    page.locator("#canvas"),
  ).not.toHaveClass(/viewport-render-pending/);

  await expect(
    page.locator("#canvas"),
  ).toHaveCSS("transform", "none");
});

test("Escape cancels canvas panning", async ({ page }) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await beginDrag(page, { x: 40, y: 30 });

  await expect(
    page.locator("#canvas"),
  ).toHaveClass(/viewport-panning/);

  await page.keyboard.press("Escape");
  await page.mouse.up();

  expect(await readCenter(page)).toEqual(center);

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);

  await expect(
    page.locator("#canvas"),
  ).toHaveCSS("transform", "none");
});

test("clicking canvas without dragging preserves artwork", async ({
  page,
}) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await page.locator("#canvas").click();

  expect(await readCenter(page)).toEqual(center);

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);

  await expect(
    page.locator("#canvas"),
  ).toHaveCSS("transform", "none");
});

// === WORKSPACE ISOLATION ===

test("canvas navigation remains disabled in Color workspace", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await expect(
    page.locator("#canvas"),
  ).not.toHaveClass(/viewport-navigation-enabled/);

  await beginDrag(page, { x: 40, y: 30 });

  await page.mouse.up();

  expect(await readCenter(page)).toEqual(center);

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);
});

test("switching workspace disables direct canvas navigation", async ({
  page,
}) => {
  await openExplore(page);

  await page.locator("#workspaceColor").click();

  await expect(
    page.locator("#canvas"),
  ).not.toHaveClass(/viewport-navigation-enabled/);

  await expect(
    page.locator("#viewportNavigationInstructions"),
  ).toBeHidden();

  await page.locator("#workspaceExplore").click();

  await expect(
    page.locator("#canvas"),
  ).toHaveClass(/viewport-navigation-enabled/);

  await expect(
    page.locator("#viewportNavigationInstructions"),
  ).toBeVisible();
});