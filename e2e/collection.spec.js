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