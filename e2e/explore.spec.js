// ============================================================
// e2e/explore.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify mathematical exploration through browser controls.
//
// WHY: Preserve predictable mathematical navigation and
//      completed-input recalculation.
//
// REQ: Incomplete numeric input MUST NOT trigger computation.
// REQ: Invalid input MUST NOT replace valid mathematical state.
// REQ: Mathematical changes MUST preserve artistic inputs.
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

  await expect(page.locator("#exploreEditor")).toBeVisible();

  return picture;
}

async function commitField(page, id, value) {
  const field = page.locator(`#${id}`);

  await field.fill(String(value));
  await field.press("Enter");
}

test("Explore displays the loaded mathematical center", async ({ page }) => {
  const picture = await openExplore(page);

  await expect(page.locator("#siteCenterX")).toHaveValue(
    String(picture.xCenter),
  );

  await expect(page.locator("#siteCenterY")).toHaveValue(
    String(picture.yCenter),
  );
});

test("completed center change recalculates artwork", async ({ page }) => {
  await openExplore(page);

  const before = await getArtworkSnapshot(page);

  await commitField(page, "siteCenterX", -0.65);

  const after = await waitForArtwork(page, {
    previousFingerprint: before.fingerprint,
  });

  expect(after.width).toBe(before.width);
  expect(after.height).toBe(before.height);

  await expect(page.locator("#siteCenterX")).toHaveValue("-0.65");
});

test("invalid input preserves the current artwork", async ({ page }) => {
  const picture = await openExplore(page);

  const before = await getArtworkSnapshot(page);

  const field = page.locator("#siteCenterX");

  await field.fill("-");
  await field.press("Enter");

  await expect(field).toHaveAttribute("aria-invalid", "true");

  await expect(page.locator("#siteEditorStatus")).toContainText(
    "Enter a valid finite number.",
  );

  expect(await getArtworkSnapshot(page)).toEqual(before);

  await field.press("Escape");

  await expect(field).toHaveValue(String(picture.xCenter));

  await expect(field).not.toHaveAttribute("aria-invalid", "true");
});

test("zoom in and out preserve the mathematical center", async ({ page }) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#magnificationSection summary").click();

  await page.locator("#siteZoomIn").click();

  await expect(page.locator("#siteScale")).toHaveValue(
    String(picture.scale * 2),
  );

  const zoomed = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await expect(page.locator("#siteCenterX")).toHaveValue(
    String(picture.xCenter),
  );

  await expect(page.locator("#siteCenterY")).toHaveValue(
    String(picture.yCenter),
  );

  await page.locator("#siteZoomOut").click();

  await expect(page.locator("#siteScale")).toHaveValue(String(picture.scale));

  const restored = await waitForArtwork(page, {
    previousFingerprint: zoomed.fingerprint,
  });

  expect(restored).toEqual(original);
});

test("changing picture width changes the rendered dimensions", async ({
  page,
}) => {
  const picture = await openExplore(page);

  await page.locator("#pictureSizeSection summary").click();

  await commitField(page, "siteImageWidth", 300);

  const artwork = await waitForArtwork(page, {
    width: 300,
    height: picture.imageHeight,
  });

  expect(artwork.width).toBe(300);
  expect(artwork.height).toBe(picture.imageHeight);
});

test("browser editing limits reject excessive image dimensions", async ({
  page,
}) => {
  await openExplore(page);

  const before = await getArtworkSnapshot(page);

  await page.locator("#pictureSizeSection summary").click();

  await commitField(page, "siteImageWidth", 100000);

  await expect(page.locator("#siteImageWidth")).toHaveAttribute(
    "aria-invalid",
    "true",
  );

  await expect(page.locator("#siteEditorStatus")).toContainText(
    "browser editing limit",
  );

  expect(await getArtworkSnapshot(page)).toEqual(before);
});

test("rotation increments immediately recalculate artwork", async ({
  page,
}) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#rotationAndMoreSection summary").click();

  await page
    .getByRole("button", {
      name: "Increase Rotation (degrees)",
      exact: true,
    })
    .click();

  await expect(page.locator("#siteRotation")).toHaveValue("1");

  const rotated = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page
    .getByRole("button", {
      name: "Decrease Rotation (degrees)",
      exact: true,
    })
    .click();

  const restored = await waitForArtwork(page, {
    previousFingerprint: rotated.fingerprint,
  });

  expect(restored).toEqual(original);
});

// === DIRECTIONAL NAVIGATION ===

test("horizontal navigation updates center and renders artwork", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#siteMoveRight").click();

  const expectedX =
    picture.xCenter + (picture.imageWidth * 0.1) / picture.scale;

  await expect
    .poll(async () => Number(await page.locator("#siteCenterX").inputValue()))
    .toBeCloseTo(expectedX, 12);

  await expect(page.locator("#siteCenterY")).toHaveValue(
    String(picture.yCenter),
  );

  const moved = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(moved.width).toBe(original.width);
  expect(moved.height).toBe(original.height);

  await page.locator("#siteMoveLeft").click();

  await expect
    .poll(async () => Number(await page.locator("#siteCenterX").inputValue()))
    .toBeCloseTo(picture.xCenter, 12);

  const restored = await waitForArtwork(page, {
    previousFingerprint: moved.fingerprint,
  });

  expect(restored).toEqual(original);
});

test("vertical navigation supports configurable movement increments", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#siteMovementFraction").selectOption("0.25");

  await page.locator("#siteMoveUp").click();

  const expectedY =
    picture.yCenter + (picture.imageHeight * 0.25) / picture.scale;

  await expect
    .poll(async () => Number(await page.locator("#siteCenterY").inputValue()))
    .toBeCloseTo(expectedY, 12);

  await expect(page.locator("#siteCenterX")).toHaveValue(
    String(picture.xCenter),
  );

  const moved = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page.locator("#siteMoveDown").click();

  await expect
    .poll(async () => Number(await page.locator("#siteCenterY").inputValue()))
    .toBeCloseTo(picture.yCenter, 12);

  const restored = await waitForArtwork(page, {
    previousFingerprint: moved.fingerprint,
  });

  expect(restored).toEqual(original);
});

test("directional navigation supports keyboard activation", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#siteMovementFraction").selectOption("0.01");

  const button = page.locator("#siteMoveRight");

  await button.focus();
  await button.press("Enter");

  const expectedX =
    picture.xCenter + (picture.imageWidth * 0.01) / picture.scale;

  await expect
    .poll(async () => Number(await page.locator("#siteCenterX").inputValue()))
    .toBeCloseTo(expectedX, 12);

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });
});
