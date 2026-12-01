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

import { readFile } from "node:fs/promises";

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

// === PERSONAL GALLERY ===

test("saved creations appear in thumbnail gallery", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Emerald Sunrise");

  const card = page.locator(".collection-card");

  await expect(card).toHaveCount(1);

  await expect(
    card.locator(".collection-card-name"),
  ).toHaveText("Emerald Sunrise");

  await expect.poll(
    () => card.locator("img").evaluate(
      (image) =>
        image.complete &&
        image.naturalWidth > 0,
    ),
  ).toBe(true);

  await expect(
    card.getByRole("button", {
      name: "Open Emerald Sunrise",
    }),
  ).toBeVisible();
});

test("collection gallery persists across reload", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Persistent gallery");

  await page.reload();

  await waitForArtwork(page);

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Persistent gallery");
});

// === OPEN SAVED ARTWORK ===

test("opening creation restores saved artwork and palette locks", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  const firstColor = page
    .locator("#hueList .color-picker")
    .first();

  await firstColor.fill("#123456");

  const savedArtwork = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page
    .locator("#hueList .color-lock-btn")
    .first()
    .click();

  await page.locator("#workspaceCollection").click();

  await saveCreation(page, "Saved interpretation");

  await page.locator("#workspaceColor").click();

  await firstColor.fill("#abcdef");

  const changed = await waitForArtwork(page, {
    previousFingerprint: savedArtwork.fingerprint,
  });

  await page.locator("#workspaceCollection").click();

  await page.getByRole("button", {
    name: "Open Saved interpretation",
  }).click();

  await expect(
    page.locator("#colorEditor"),
  ).toBeVisible();

  const restored = await waitForArtwork(page, {
    previousFingerprint: changed.fingerprint,
  });

  expect(restored).toEqual(savedArtwork);

  await expect(firstColor).toHaveValue("#123456");

  await expect(
    page.locator("#hueList .color-lock-btn").first(),
  ).toHaveAttribute("aria-pressed", "true");

  const history = await page.evaluate(async () => {
    const {
      canUndoColor,
      canRedoColor,
    } = await import(
      "/state/state-color-history.js"
    );

    return {
      undo: canUndoColor(),
      redo: canRedoColor(),
    };
  });

  expect(history).toEqual({
    undo: false,
    redo: false,
  });
});

test("opening creation restores mathematical parameters", async ({
  page,
}) => {
  const picture = await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#workspaceExplore").click();

  await page.locator("#siteMoveRight").click();

  const moved = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  const savedCenter = await page
    .locator("#siteCenterX")
    .inputValue();

  await page.locator("#workspaceCollection").click();

  await saveCreation(page, "New mathematical site");

  await page.locator("#workspaceExplore").click();

  await page.locator("#siteMoveRight").click();

  const changed = await waitForArtwork(page, {
    previousFingerprint: moved.fingerprint,
  });

  await page.locator("#workspaceCollection").click();

  await page.getByRole("button", {
    name: "Open New mathematical site",
  }).click();

  const restored = await waitForArtwork(page, {
    previousFingerprint: changed.fingerprint,
  });

  expect(restored).toEqual(moved);

  await page.locator("#workspaceExplore").click();

  await expect(
    page.locator("#siteCenterX"),
  ).toHaveValue(savedCenter);

  await expect(
    page.locator("#siteScale"),
  ).toHaveValue(String(picture.scale));
});

// === RENAME AND DELETE ===

test("renaming creation does not modify its artwork", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original name");

  const [before] = await readCollection(page);

  const artwork = await getArtworkSnapshot(page);

  await page.getByRole("button", {
    name: "Rename Original name",
  }).click();

  await expect(
    page.locator("#collectionRenameDialog"),
  ).toBeVisible();

  await page
    .locator("#collectionRenameInput")
    .fill("Northern Lights");

  await page
    .locator("#collectionRenameSave")
    .click();

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Northern Lights");

  const [after] = await readCollection(page);

  expect(after).toEqual({
    ...before,

    name: "Northern Lights",
    updatedAt: after.updatedAt,
  });

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(artwork);
});

test("cancelling rename preserves creation", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Keep this name");

  const before = await readCollection(page);

  await page.getByRole("button", {
    name: "Rename Keep this name",
  }).click();

  await page
    .locator("#collectionRenameInput")
    .fill("Unwanted name");

  await page
    .locator("#collectionRenameCancel")
    .click();

  await expect(
    page.locator("#collectionRenameDialog"),
  ).not.toBeVisible();

  expect(await readCollection(page)).toEqual(before);
});

test("deleting creation preserves current artwork and other records", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Keep this creation");

  await saveCreation(page, "Remove this creation");

  const original = await getArtworkSnapshot(page);

  page.once("dialog", (dialog) => {
    void dialog.accept();
  });

  await page.getByRole("button", {
    name: "Delete Remove this creation",
  }).click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Keep this creation");

  const entries = await readCollection(page);

  expect(entries).toHaveLength(1);

  expect(entries[0].name).toBe(
    "Keep this creation",
  );

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);
});

test("cancelling deletion preserves saved creation", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Keep this creation");

  const before = await readCollection(page);

  page.once("dialog", (dialog) => {
    void dialog.dismiss();
  });

  await page.getByRole("button", {
    name: "Delete Keep this creation",
  }).click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  expect(await readCollection(page)).toEqual(before);
});

// === UPDATE EXISTING AND SAVE AS NEW ===

/**
 * Open a saved creation through the personal gallery.
 */
async function openSavedCreation(page, name) {
  await page.locator("#workspaceCollection").click();

  await page.getByRole("button", {
    name: `Open ${name}`,
    exact: true,
  }).click();

  await expect(
    page.locator("#colorEditor"),
  ).toBeVisible();

  await waitForArtwork(page);
}

/**
 * Update the explicitly associated personal creation.
 */
async function updateCreation(page, name) {
  await page.locator("#workspaceCollection").click();

  await page.locator("#collectionArtworkName").fill(name);

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeEnabled();

  await page.locator("#collectionUpdateBtn").click();

  await expect(
    page.locator("#collectionSaveStatus"),
  ).toHaveText(
    `Updated "${name}" in your collection.`,
  );

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeEnabled();
}

test("new artwork offers only Add to Collection", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeHidden();

  await expect(
    page.locator("#collectionSaveLabel"),
  ).toHaveText("Add to Collection");
});

test("opened creation offers explicit update and save as new", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  await openSavedCreation(
    page,
    "Original creation",
  );

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeEnabled();

  await expect(
    page.locator("#collectionSaveLabel"),
  ).toHaveText("Save as New");

  await expect(
    page.locator("#collectionActiveStatus"),
  ).toHaveText("Editing: Original creation");
});

test("updating artwork replaces one record without changing identity", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  const [before] = await readCollection(page);

  await openSavedCreation(
    page,
    "Original creation",
  );

  const original = await getArtworkSnapshot(page);

  await page
    .locator("#hueList .color-picker")
    .first()
    .fill("#123456");

  const changed = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await updateCreation(
    page,
    "Revised creation",
  );

  const entries = await readCollection(page);

  expect(entries).toHaveLength(1);

  const after = entries[0];

  expect(after.id).toBe(before.id);

  expect(after.picture.id).toBe(before.picture.id);

  expect(after.createdAt).toBe(before.createdAt);

  expect(after.name).toBe("Revised creation");

  expect(after.picture.hues[0]).toMatchObject({
    r: 18,
    g: 52,
    b: 86,
  });

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(changed);

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");
});

test("successive updates advance the active creation revision", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  await openSavedCreation(
    page,
    "Original creation",
  );

  await updateCreation(page, "First revision");

  const [first] = await readCollection(page);

  await updateCreation(page, "Second revision");

  const [second] = await readCollection(page);

  expect(second.id).toBe(first.id);

  expect(second.name).toBe("Second revision");

  expect(
    Date.parse(second.updatedAt),
  ).toBeGreaterThan(
    Date.parse(first.updatedAt),
  );

  expect(await readCollection(page)).toHaveLength(1);
});

test("save as new preserves original saved artwork", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  const [before] = await readCollection(page);

  await openSavedCreation(
    page,
    "Original creation",
  );

  const original = await getArtworkSnapshot(page);

  await page
    .locator("#hueList .color-picker")
    .first()
    .fill("#123456");

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page.locator("#workspaceCollection").click();

  await saveCreation(page, "New interpretation");

  const entries = await readCollection(page);

  expect(entries).toHaveLength(2);

  expect(
    entries.find(
      (entry) => entry.id === before.id,
    ),
  ).toEqual(before);

  const copy = entries.find(
    (entry) => entry.id !== before.id,
  );

  expect(copy.name).toBe("New interpretation");

  expect(copy.picture.id).not.toBe(before.picture.id);

  expect(copy.source).toBe(before.source);
  expect(copy.sourceName).toBe(before.sourceName);

  expect(copy.picture.hues[0]).toMatchObject({
    r: 18,
    g: 52,
    b: 86,
  });
});

test("deleting active creation disables updating but preserves artwork", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Active creation");

  await openSavedCreation(
    page,
    "Active creation",
  );

  const original = await getArtworkSnapshot(page);

  await page.locator("#workspaceCollection").click();

  page.once("dialog", (dialog) => {
    void dialog.accept();
  });

  await page.getByRole("button", {
    name: "Delete Active creation",
  }).click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("0 saved creations");

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeHidden();

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);

  await saveCreation(page, "Recovered creation");

  expect(await readCollection(page)).toHaveLength(1);
});

test("renaming active creation preserves subsequent update eligibility", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  await openSavedCreation(
    page,
    "Original creation",
  );

  await page.locator("#workspaceCollection").click();

  await page.getByRole("button", {
    name: "Rename Original creation",
  }).click();

  await page
    .locator("#collectionRenameInput")
    .fill("Renamed creation");

  await page
    .locator("#collectionRenameSave")
    .click();

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Renamed creation");

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeEnabled();

  await updateCreation(
    page,
    "Updated after rename",
  );

  const entries = await readCollection(page);

  expect(entries).toHaveLength(1);

  expect(entries[0].name).toBe(
    "Updated after rename",
  );
});

test("reloading application clears active update association", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Saved creation");

  await openSavedCreation(
    page,
    "Saved creation",
  );

  await page.reload();

  await waitForArtwork(page);

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator("#collectionUpdateBtn"),
  ).toBeHidden();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");
});

// === PORTABLE ARTWORK AND COLLECTION TRANSFER ===

/**
 * Export a collection through the actual user interface.
 */
async function downloadCollectionBackup(page) {
  const downloadPromise =
    page.waitForEvent("download");

  await page.locator("#collectionExportBtn").click();

  const download = await downloadPromise;

  const path = await download.path();

  return {
    filename: download.suggestedFilename(),

    json: await readFile(path, "utf8"),
  };
}

/**
 * Import a portable backup through the file input.
 */
async function importBackup(page, json) {
  await page.locator(
    "#collectionImportFile",
  ).setInputFiles({
    name: "test.mandart-collection.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });

  await expect(
    page.locator("#collectionImportBtn"),
  ).toBeEnabled();
}

test("empty collection permits import but not export", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("0 saved creations");

  await expect(
    page.locator("#collectionExportBtn"),
  ).toBeDisabled();

  await expect(
    page.locator("#collectionImportBtn"),
  ).toBeEnabled();
});

test("individual export preserves saved picture definition", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Portable Artwork");

  const [entry] = await readCollection(page);

  const downloadPromise =
    page.waitForEvent("download");

  await page.getByRole("button", {
    name: "Export Portable Artwork",
    exact: true,
  }).click();

  const download = await downloadPromise;

  expect(
    download.suggestedFilename(),
  ).toBe("Portable_Artwork.mandart");

  const exported = JSON.parse(
    await readFile(
      await download.path(),
      "utf8",
    ),
  );

  expect(exported).toEqual(entry.picture);
});

test("individual backup preserves personal creation metadata", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Portable Creation");

  const [entry] = await readCollection(page);

  const downloadPromise =
    page.waitForEvent("download");

  await page.getByRole("button", {
    name: "Backup Portable Creation",
    exact: true,
  }).click();

  const download = await downloadPromise;

  expect(
    download.suggestedFilename(),
  ).toBe(
    "Portable_Creation.mandart-collection.json",
  );

  const backup = JSON.parse(
    await readFile(
      await download.path(),
      "utf8",
    ),
  );

  expect(backup.format).toBe(
    "mandart-collection",
  );

  expect(backup.creations).toHaveLength(1);

  expect(
    backup.creations[0].id,
  ).toBe(entry.id);

  expect(
    backup.creations[0].paletteLocks,
  ).toEqual(entry.paletteLocks);

  expect(
    backup.creations[0].thumbnail.base64.length,
  ).toBeGreaterThan(0);
});

test("collection export includes all saved creations", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "First creation");

  await saveCreation(page, "Second creation");

  const original = await readCollection(page);

  const backup = await downloadCollectionBackup(
    page,
  );

  expect(backup.filename).toMatch(
    /\.mandart-collection\.json$/,
  );

  const parsed = JSON.parse(backup.json);

  expect(parsed.creations).toHaveLength(2);

  expect(
    parsed.creations.map((entry) => entry.id).sort(),
  ).toEqual(
    original.map((entry) => entry.id).sort(),
  );
});

test("collection backup restores deleted creations", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Recoverable creation");

  const before = await readCollection(page);

  const original = await getArtworkSnapshot(page);

  const backup = await downloadCollectionBackup(
    page,
  );

  page.once("dialog", (dialog) => {
    void dialog.accept();
  });

  await page.getByRole("button", {
    name: "Delete Recoverable creation",
    exact: true,
  }).click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("0 saved creations");

  await importBackup(page, backup.json);

  await expect(
    page.locator("#collectionTransferStatus"),
  ).toHaveText(
    "Imported: 1. Already present: 0.",
  );

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  expect(await readCollection(page)).toEqual(
    before,
  );

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(original);
});

test("collection import preserves newer existing artwork", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Original creation");

  const backup = await downloadCollectionBackup(
    page,
  );

  await page.getByRole("button", {
    name: "Rename Original creation",
    exact: true,
  }).click();

  await page
    .locator("#collectionRenameInput")
    .fill("Newer creation");

  await page
    .locator("#collectionRenameSave")
    .click();

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Newer creation");

  const newer = await readCollection(page);

  await importBackup(page, backup.json);

  await expect(
    page.locator("#collectionTransferStatus"),
  ).toHaveText(
    "Imported: 0. Already present: 1.",
  );

  expect(await readCollection(page)).toEqual(
    newer,
  );
});

test("invalid collection backup preserves existing creations", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Protected creation");

  const original = await readCollection(page);

  await importBackup(page, "{invalid json");

  await expect(
    page.locator("#collectionTransferStatus"),
  ).toHaveText(
    "Transfer failed: Collection backup contains invalid JSON.",
  );

  expect(await readCollection(page)).toEqual(
    original,
  );
});

test("restored collection remains available after reload", async ({
  page,
}) => {
  await openCollectionWorkspace(page);

  await saveCreation(page, "Persistent backup");

  const backup = await downloadCollectionBackup(
    page,
  );

  page.once("dialog", (dialog) => {
    void dialog.accept();
  });

  await page.getByRole("button", {
    name: "Delete Persistent backup",
    exact: true,
  }).click();

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("0 saved creations");

  await importBackup(page, backup.json);

  await expect(
    page.locator("#collectionCount"),
  ).toHaveText("1 saved creation");

  await page.reload();

  await waitForArtwork(page);

  await page.locator("#workspaceCollection").click();

  await expect(
    page.locator(".collection-card-name"),
  ).toHaveText("Persistent backup");

  await expect.poll(
    () => page.locator(
      ".collection-card img",
    ).evaluate(
      (image) =>
        image.complete &&
        image.naturalWidth > 0,
    ),
  ).toBe(true);
});

// === STORAGE CAPACITY AND PERSISTENCE ===

/**
 * Supply deterministic browser storage information.
 *
 * OBS: Only advisory storage APIs are overridden.
 *      IndexedDB and the mathematical engine remain real.
 */
async function configureStorageInformation(
  page,
  {
    usage = 1024,
    quota = 1024 ** 3,
    persistent = false,
    grant = true,
  } = {},
) {
  await page.addInitScript(
    ({ usage, quota, persistent, grant }) => {
      let granted = persistent;

      window.__persistenceRequests = 0;

      Object.defineProperties(
        navigator.storage,
        {
          estimate: {
            configurable: true,

            value: async () => ({
              usage,
              quota,
            }),
          },

          persisted: {
            configurable: true,

            value: async () => granted,
          },

          persist: {
            configurable: true,

            value: async () => {
              window.__persistenceRequests++;

              if (grant) {
                granted = true;
              }

              return grant;
            },
          },
        },
      );
    },
    {
      usage,
      quota,
      persistent,
      grant,
    },
  );
}

test("collection displays estimated browser storage capacity", async ({
  page,
}) => {
  await configureStorageInformation(page, {
    usage: 1024 ** 2,
    quota: 1024 ** 3,
  });

  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionStorageUsage"),
  ).toHaveText("1 MiB");

  await expect(
    page.locator("#collectionStorageQuota"),
  ).toHaveText("1 GiB");

  await expect(
    page.locator("#collectionStorageAvailable"),
  ).toHaveText("1023 MiB");

  await expect(
    page.locator("#collectionStorageProgress"),
  ).toBeVisible();

  await expect(
    page.locator("#collectionStorageWarning"),
  ).toBeHidden();
});

test("collection does not request persistence automatically", async ({
  page,
}) => {
  await configureStorageInformation(page);

  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionPersistBtn"),
  ).toBeEnabled();

  expect(
    await page.evaluate(
      () => window.__persistenceRequests,
    ),
  ).toBe(0);

  await saveCreation(page, "Local artwork");

  expect(
    await page.evaluate(
      () => window.__persistenceRequests,
    ),
  ).toBe(0);
});

test("explicit persistence grant updates collection controls", async ({
  page,
}) => {
  await configureStorageInformation(page);

  await openCollectionWorkspace(page);

  await page.locator(
    "#collectionPersistBtn",
  ).click();

  await expect(
    page.locator("#collectionPersistenceStatus"),
  ).toHaveText(
    "Persistent storage is enabled.",
  );

  await expect(
    page.locator("#collectionPersistBtn"),
  ).toBeHidden();

  await expect(
    page.locator("#collectionStorageStatus"),
  ).toHaveText(
    "Persistent storage granted by the browser.",
  );

  expect(
    await page.evaluate(
      () => window.__persistenceRequests,
    ),
  ).toBe(1);
});

test("denied persistence does not prevent saving artwork", async ({
  page,
}) => {
  await configureStorageInformation(page, {
    grant: false,
  });

  await openCollectionWorkspace(page);

  await page.locator(
    "#collectionPersistBtn",
  ).click();

  await expect(
    page.locator("#collectionStorageStatus"),
  ).toHaveText(
    "Persistent storage was not granted. " +
    "Continue keeping collection backups.",
  );

  await expect(
    page.locator("#collectionPersistBtn"),
  ).toBeEnabled();

  await saveCreation(
    page,
    "Artwork without persistence grant",
  );

  expect(
    await readCollection(page),
  ).toHaveLength(1);
});

test("existing persistent storage requires no additional request", async ({
  page,
}) => {
  await configureStorageInformation(page, {
    persistent: true,
  });

  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionPersistenceStatus"),
  ).toHaveText(
    "Persistent storage is enabled.",
  );

  await expect(
    page.locator("#collectionPersistBtn"),
  ).toBeHidden();

  expect(
    await page.evaluate(
      () => window.__persistenceRequests,
    ),
  ).toBe(0);
});

test("collection warns when browser storage approaches quota", async ({
  page,
}) => {
  await configureStorageInformation(page, {
    usage: 900,
    quota: 1000,
  });

  await openCollectionWorkspace(page);

  await expect(
    page.locator("#collectionStorageWarning"),
  ).toBeVisible();

  // REQ: Advisory capacity warnings must not
  //      disable legitimate saving operations.
  await expect(
    page.locator("#collectionSaveBtn"),
  ).toBeEnabled();
});