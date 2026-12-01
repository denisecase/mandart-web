// ============================================================
// e2e/palette-reorder.spec.js
// ============================================================
//
// WHAT: Verify direct manipulation of palette entries.
//
// REQ: Commit reordering only when interaction completes.
// REQ: Preserve locks and artistic history.
// REQ: Support cancellation and keyboard interaction.
// REQ: Preserve mathematical geometry.
// ============================================================

import { test, expect } from "@playwright/test";

import { openArtwork, waitForArtwork } from "./helpers/artwork.js";

function getRows(page) {
  return page.locator("#hueList .hue-row");
}

async function readColors(page) {
  const inputs = getRows(page).locator(".color-picker");

  // WHY: Initial artwork rendering and palette control
  //      initialization have independent lifecycles.
  await expect(inputs.first()).toBeAttached();

  return inputs.evaluateAll(
    (elements) => elements.map((input) => input.value),
  );
}

async function expectColors(page, colors) {
  await expect.poll(() => readColors(page)).toEqual(colors);
}

test("pointer drag moves color and preserves its lock", async ({ page }) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);
  const colors = await readColors(page);

  const rows = getRows(page);

  await rows.nth(0).locator(".color-lock-btn").click();

  const handle = rows.nth(0).locator(".drag-handle");

  await handle.scrollIntoViewIfNeeded();
  await rows.nth(2).scrollIntoViewIfNeeded();

  const start = await handle.boundingBox();
  const target = await rows.nth(2).boundingBox();

  expect(start).not.toBeNull();
  expect(target).not.toBeNull();

  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();

  await page.mouse.move(x, target.y + target.height / 2 + 5, { steps: 15 });

  // REQ: Preview must not commit palette state.
  await expectColors(page, colors);

  await page.mouse.up();

  const reordered = [colors[1], colors[2], colors[0], ...colors.slice(3)];

  await expectColors(page, reordered);

  await expect(rows.nth(2).locator(".color-lock-btn")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const artwork = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(artwork.width).toBe(original.width);
  expect(artwork.height).toBe(original.height);

  await page.locator("#undoColorBtn").click();

  await expectColors(page, colors);

  await expect(rows.nth(0).locator(".color-lock-btn")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const restored = await waitForArtwork(page, {
    previousFingerprint: artwork.fingerprint,
  });

  expect(restored).toEqual(original);
});

test("keyboard reorder commits one artistic transaction", async ({ page }) => {
  await openArtwork(page);

  const colors = await readColors(page);
  const rows = getRows(page);

  const handle = rows.nth(0).locator(".drag-handle");

  await handle.focus();

  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");

  await expectColors(page, colors);

  await page.keyboard.press("Space");

  await expectColors(page, [
    colors[1],
    colors[2],
    colors[0],
    ...colors.slice(3),
  ]);

  await expect(rows.nth(2).locator(".drag-handle")).toBeFocused();

  await page.locator("#undoColorBtn").click();

  await expectColors(page, colors);

  await expect(page.locator("#undoColorBtn")).toBeDisabled();
});

test("Escape cancels keyboard reorder", async ({ page }) => {
  await openArtwork(page);

  const colors = await readColors(page);

  const handle = getRows(page).nth(0).locator(".drag-handle");

  await handle.focus();

  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");

  await expectColors(page, colors);

  await expect(page.locator(".palette-reorder-lifted")).toHaveCount(0);

  await expect(page.locator("#undoColorBtn")).toBeDisabled();
});

test("Escape cancels pointer reorder", async ({ page }) => {
  await openArtwork(page);

  const colors = await readColors(page);

  const handle = getRows(page).nth(0).locator(".drag-handle");

  await handle.scrollIntoViewIfNeeded();

  const bounds = await handle.boundingBox();

  expect(bounds).not.toBeNull();

  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();

  await page.mouse.move(x, y + 80, { steps: 10 });

  await expect(page.locator(".palette-reorder-lifted")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await page.mouse.up();

  await expectColors(page, colors);

  await expect(page.locator(".palette-reorder-lifted")).toHaveCount(0);

  await expect(page.locator("#undoColorBtn")).toBeDisabled();
});

test("move buttons provide a non-drag alternative", async ({ page }) => {
  await openArtwork(page);

  const colors = await readColors(page);
  const rows = getRows(page);

  await rows.nth(0).locator('[data-palette-move="1"]').click();

  await expectColors(page, [colors[1], colors[0], ...colors.slice(2)]);

  await rows.nth(1).locator('[data-palette-move="-1"]').click();

  await expectColors(page, colors);
});

test("ordinary color editing does not initiate reordering", async ({
  page,
}) => {
  await openArtwork(page);

  await getRows(page).nth(0).locator(".color-picker").fill("#123456");

  await expect(page.locator(".palette-reorder-lifted")).toHaveCount(0);

  await expect(getRows(page).nth(0).locator(".color-picker")).toHaveValue(
    "#123456",
  );
});

// === PALETTE DUPLICATION ===

test("duplicate color appears below original and starts unlocked", async ({
  page,
}) => {
  await openArtwork(page);

  const colors = await readColors(page);
  const rows = getRows(page);

  await rows.nth(0).locator(".color-lock-btn").click();

  await rows.nth(0).locator(".copy-color-btn").click();

  await expectColors(page, [colors[0], colors[0], ...colors.slice(1)]);

  await expect(rows.nth(0).locator(".color-lock-btn")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await expect(rows.nth(1).locator(".color-lock-btn")).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await expect(rows.nth(1).locator(".drag-handle")).toBeFocused();

  await page.locator("#undoColorBtn").click();

  await expectColors(page, colors);

  await page.locator("#redoColorBtn").click();

  await expectColors(page, [colors[0], colors[0], ...colors.slice(1)]);
});

test("duplicated color can be edited and moved independently", async ({
  page,
}) => {
  await openArtwork(page);

  const colors = await readColors(page);
  const rows = getRows(page);

  await rows.nth(0).locator(".copy-color-btn").click();

  await rows.nth(1).locator(".color-picker").fill("#123456");

  await expectColors(page, [colors[0], "#123456", ...colors.slice(1)]);

  await rows.nth(1).locator('[data-palette-move="1"]').click();

  await expectColors(page, [
    colors[0],
    colors[1],
    "#123456",
    ...colors.slice(2),
  ]);
});
