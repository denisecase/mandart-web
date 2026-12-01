// ============================================================
// e2e/collection.spec.js
// ============================================================
//
// WHAT: Personal artwork collection integration tests.
//
// REQ: Use real rendering and IndexedDB persistence.
// REQ: Preserve current artwork while saving.
// REQ: Preserve independent mathematical and artistic snapshots.
// REQ: Verify actual thumbnail image encoding.
// REQ: Preserve saved creations across page reloads.
// ============================================================

import { test, expect } from "@playwright/test";

import {
  openArtwork,
  getArtworkSnapshot,
  waitForArtwork,
} from "./helpers/artwork.js";

/**
 * Open the collection workspace with rendered artwork.
 */
async function openCollectionWorkspace(page) {
  const picture = await openArtwork(page);

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator("#collectionEditor"),
  ).toBeVisible();

  await expect(
    page.locator("#collectionSaveBtn"),
  ).toBeEnabled();

  return picture;
}

/**
 * Save a creation through the actual user interface.
 */
async function saveCreation(page, name) {
  await page.locator("#collectionArtworkName").fill(name);

  await page.locator("#collectionSaveBtn").click();

  await expect(
    page.locator("#collectionSaveStatus"),
  ).toHaveText(
    `Saved "${name}" to your collection.`,
  );

  await expect(
    page.locator("#collectionSaveBtn"),
  ).toBeEnabled();
}

/**
 * Inspect persistent collection records.
 *
 * OBS: Playwright provides an isolated browser context
 *      for each test.
 */
async function readCollection(page) {
  return page.evaluate(async () => {
    const { openCollection } = await import(
      "/services/storage-collection.js"
    );

    const collection = await openCollection();

    try {
      return (await collection.list()).map(
        (entry) => ({
          ...entry,

          thumbnail: entry.thumbnail
            ? {
                type: entry.thumbnail.type,
                size: entry.thumbnail.size,
              }
            : null,
        }),
      );
    } finally {
      collection.close();
    }
  });
}

// === BASIC COLLECTION SAVING ===

test("collection saves current artwork without changing it", async ({
  page,
}) => {
  const picture =
    await openCollectionWorkspace(page);

  const original = await getArtworkSnapshot(page);

  await saveCreation(page, "Emerald Sunrise");

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  const entries = await readCollection(page);

  expect(entries).toHaveLength(1);

  const entry = entries[0];

  expect(entry.name).toBe("Emerald Sunrise");

  expect(entry.picture.imageWidth).toBe(
    picture.imageWidth,
  );

  expect(entry.picture.imageHeight).toBe(
    picture.imageHeight,
  );

  expect(entry.picture.xCenter).toBe(
    picture.xCenter,
  );

  expect(entry.picture.yCenter).toBe(
    picture.yCenter,
  );

  expect(entry.picture.scale).toBe(
    picture.scale,
  );

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);
});

test("collection preserves edited colors and locks", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  const firstColor = page
    .locator("#hueList .color-picker")
    .first();

  await firstColor.fill("#123456");

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page
    .locator("#hueList .color-lock-btn")
    .first()
    .click();

  await page.locator("#workspaceCollection").click();

  await saveCreation(page, "Personal colors");

  const [entry] = await readCollection(page);

  expect(entry.picture.hues[0]).toMatchObject({
    r: 18,
    g: 52,
    b: 86,
  });

  expect(entry.paletteLocks[0]).toBe(true);
});

test("collection saves a valid PNG thumbnail", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Thumbnail test");

  const thumbnail = await page.evaluate(async () => {
    const { openCollection } = await import(
      "/services/storage-collection.js"
    );

    const collection = await openCollection();

    try {
      const [entry] = await collection.list();

      const bitmap = await createImageBitmap(
        entry.thumbnail,
      );

      try {
        return {
          type: entry.thumbnail.type,

          width: bitmap.width,
          height: bitmap.height,

          size: entry.thumbnail.size,
        };
      } finally {
        bitmap.close();
      }
    } finally {
      collection.close();
    }
  });

  expect(thumbnail.type).toBe("image/png");
  expect(thumbnail.width).toBe(240);
  expect(thumbnail.height).toBe(200);
  expect(thumbnail.size).toBeGreaterThan(0);
});

// === INDEPENDENT PERSONAL CREATIONS ===

test("multiple saves create independent artwork identities", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "My discovery");

  await saveCreation(page, "My discovery");

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("2 saved creations");

  const entries = await readCollection(page);

  expect(entries).toHaveLength(2);

  expect(entries[0].id).not.toBe(entries[1].id);

  expect(entries[0].name).toBe(entries[1].name);
});

test("later artistic edits do not modify saved creations", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original interpretation");

  const originalEntries = await readCollection(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#workspaceColor").click();

  await page
    .locator("#hueList .color-picker")
    .first()
    .fill("#123456");

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(
    await readCollection(page),
  ).toEqual(originalEntries);
});

// === PERSISTENCE AND VALIDATION ===

test("saved collection survives application reload", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Persistent creation");

  await page.reload();

  await waitForArtwork(page);

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  const entries = await readCollection(page);

  expect(entries).toHaveLength(1);

  expect(entries[0].name).toBe(
    "Persistent creation",
  );
});

test("collection rejects blank artwork names", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await page
    .locator("#collectionArtworkName")
    .fill("   ");

  await expect(
    page.locator("#collectionSaveBtn"),
  ).toBeDisabled();

  expect(await readCollection(page)).toHaveLength(0);
});

test("collection refuses to save while rendering is pending", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  const result = await page.evaluate(async () => {
    const {
      saveCurrentArtworkToCollection,
    } = await import(
      "/services/actions-collection.js"
    );

    const container = document.getElementById(
      "canvasContainer",
    );

    container.setAttribute("aria-busy", "true");

    try {
      await saveCurrentArtworkToCollection(
        "Incomplete artwork",
      );

      return null;
    } catch (error) {
      return error.message;
    } finally {
      container.setAttribute("aria-busy", "false");
    }
  });

  expect(result).toBe(
    "Wait for the current artwork to finish rendering.",
  );

  expect(await readCollection(page)).toHaveLength(0);
});

test("collection refuses mismatched rendered and current inputs", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  const result = await page.evaluate(async () => {
    const {
      canSaveCurrentArtwork,
    } = await import(
      "/services/actions-collection.js"
    );

    const {
      updateShapeState,
      getShapeState,
    } = await import(
      "/state/state-shape-inputs.js"
    );

    const container = document.getElementById(
      "canvasContainer",
    );

    const shape = getShapeState();

    updateShapeState({
      x_center: shape.x_center + 0.1,
    });

    const previousBusy =
      container.getAttribute("aria-busy");

    // WHY: Simulate an idle rendering indicator while
    //      the pixels still represent previous inputs.
    container.setAttribute("aria-busy", "false");

    try {
      return canSaveCurrentArtwork();
    } finally {
      container.setAttribute(
        "aria-busy",
        previousBusy ?? "true",
      );
    }
  });

  expect(result).toBe(false);
});