// ============================================================
// e2e/color.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify browser-based artistic editing workflows.
//
// WHY: Coloring is the primary MandArt creative experience.
//
// REQ: Color changes MUST preserve mathematical inputs.
// REQ: Undo and redo MUST restore prior artistic results.
// REQ: Original artwork colors MUST remain recoverable.
// ============================================================

import { test, expect } from "@playwright/test";

import {
  openArtwork,
  waitForArtwork,
} from "./helpers/artwork.js";

/**
 * Read the committed mathematical inputs through the
 * application's existing Explore controls.
 */
async function readShapeControls(page) {
  await page.locator("#workspaceExplore").click();

  const values = await page.locator("#exploreEditor").evaluate(
    (editor) => {
      const ids = [
        "siteImageWidth",
        "siteImageHeight",
        "siteCenterX",
        "siteCenterY",
        "siteScale",
        "siteRotation",
        "siteIterations",
        "siteEscapeRadiusSquared",
        "siteExponent",
        "siteFractionalIterationMin",
      ];

      return Object.fromEntries(
        ids.map((id) => [
          id,
          editor.querySelector(`#${id}`).value,
        ]),
      );
    },
  );

  await page.locator("#workspaceColor").click();

  return values;
}

async function changeInteriorColor(page, color) {
  await page.locator("#mandColorPicker").fill(color);
}

test("interior recoloring changes artwork without changing shape", async ({
  page,
}) => {
  await openArtwork(page);

  const before = await waitForArtwork(page);
  const shapeBefore = await readShapeControls(page);

  await changeInteriorColor(page, "#ff0000");

  const after = await waitForArtwork(page, {
    previousFingerprint: before.fingerprint,
  });

  const shapeAfter = await readShapeControls(page);

  expect(after.width).toBe(before.width);
  expect(after.height).toBe(before.height);
  expect(after.fingerprint).not.toBe(before.fingerprint);
  expect(after.blackPixels).toBeLessThan(before.blackPixels);

  expect(shapeAfter).toEqual(shapeBefore);
});

test("undo and redo restore rendered artwork", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);

  await changeInteriorColor(page, "#ff0000");

  const recolored = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  const undo = page.locator("#undoColorBtn");
  const redo = page.locator("#redoColorBtn");

  await expect(undo).toBeEnabled();
  await undo.click();

  const undone = await waitForArtwork(page, {
    previousFingerprint: recolored.fingerprint,
  });

  expect(undone.fingerprint).toBe(original.fingerprint);

  await expect(redo).toBeEnabled();
  await redo.click();

  const redone = await waitForArtwork(page, {
    previousFingerprint: undone.fingerprint,
  });

  expect(redone.fingerprint).toBe(recolored.fingerprint);
});

test("restore original colors restores the original artwork", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);

  await changeInteriorColor(page, "#ffffff");

  const recolored = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page.locator("#restoreOriginalColorsBtn").click();

  const restored = await waitForArtwork(page, {
    previousFingerprint: recolored.fingerprint,
  });

  expect(restored).toEqual(original);
});

test("palette adjustments recolor artwork immediately", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);
  const shapeBefore = await readShapeControls(page);

  await page.locator("#paletteAdjustmentSection summary").click();

  const hue = page.locator("#globalHueShift");

  await hue.press("ArrowRight");

  await expect(page.locator("#globalHueDisplay")).toHaveText("1°");

  const adjusted = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(adjusted.fingerprint).not.toBe(original.fingerprint);

  await hue.press("ArrowRight");

  await expect(page.locator("#globalHueDisplay")).toHaveText("2°");

  const adjustedAgain = await waitForArtwork(page, {
    previousFingerprint: adjusted.fingerprint,
  });

  await page.locator("#resetPaletteAdjustmentsBtn").click();

  const restored = await waitForArtwork(page, {
    previousFingerprint: adjustedAgain.fingerprint,
  });

  expect(restored).toEqual(original);
  expect(await readShapeControls(page)).toEqual(shapeBefore);
});

test("color spacing recolors artwork immediately and supports reset", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);
  const shapeBefore = await readShapeControls(page);

  await page.locator("#colorSettings summary").click();

  const blocks = page.locator("#nBlocks");
  const originalValue = await blocks.inputValue();

  await blocks.press("ArrowUp");

  await expect(blocks).toHaveValue(
    String(Number(originalValue) + 1),
  );

  const adjusted = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(adjusted.fingerprint).not.toBe(original.fingerprint);

  const reset = page.locator("#resetColorSpacingBtn");

  await expect(reset).toBeEnabled();
  await reset.click();

  const restored = await waitForArtwork(page, {
    previousFingerprint: adjusted.fingerprint,
  });

  await expect(blocks).toHaveValue(originalValue);
  await expect(reset).toBeDisabled();

  expect(restored).toEqual(original);
  expect(await readShapeControls(page)).toEqual(shapeBefore);
});

// === ARTISTIC HISTORY KEYBOARD SHORTCUTS ===

for (const [undoShortcut, redoShortcut] of [
  ["Control+z", "Control+y"],
  ["Control+z", "Control+Shift+z"],
  ["Meta+z", "Meta+Shift+z"],
  ["Meta+z", "Meta+y"],
]) {
  test(
    `artistic history supports ${undoShortcut} and ${redoShortcut}`,
    async ({ page }) => {
      await openArtwork(page);

      const original = await waitForArtwork(page);

      const shapeBefore = await readShapeControls(page);

      await changeInteriorColor(page, "#ff0000");

      const recolored = await waitForArtwork(page, {
        previousFingerprint: original.fingerprint,
      });

      await page.locator("#workspaceColor").focus();

      await page.keyboard.press(undoShortcut);

      const undone = await waitForArtwork(page, {
        previousFingerprint: recolored.fingerprint,
      });

      expect(undone).toEqual(original);

      await expect(
        page.locator("#redoColorBtn"),
      ).toBeEnabled();

      await page.keyboard.press(redoShortcut);

      const redone = await waitForArtwork(page, {
        previousFingerprint: undone.fingerprint,
      });

      expect(redone).toEqual(recolored);

      expect(
        await readShapeControls(page),
      ).toEqual(shapeBefore);
    },
  );
}

test("artistic shortcuts preserve native text editing", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);

  await changeInteriorColor(page, "#ff0000");

  const recolored = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page.locator("#workspaceCollection").click();

  const name = page.locator("#collectionArtworkName");

  await name.fill("");

  await name.pressSequentially("My artwork");

  await name.press("Control+z");

  expect(
    await name.inputValue(),
  ).not.toBe("My artwork");

  await page.locator("#workspaceColor").click();

  expect(
    await waitForArtwork(page),
  ).toEqual(recolored);

  await expect(
    page.locator("#undoColorBtn"),
  ).toBeEnabled();
});

test("artistic shortcuts do not change artwork with empty history", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await waitForArtwork(page);

  await page.locator("#workspaceColor").focus();

  await page.keyboard.press("Control+z");

  await page.keyboard.press("Control+y");

  expect(
    await waitForArtwork(page),
  ).toEqual(original);

  await expect(
    page.locator("#undoColorBtn"),
  ).toBeDisabled();

  await expect(
    page.locator("#redoColorBtn"),
  ).toBeDisabled();
});
