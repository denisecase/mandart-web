// ============================================================
// e2e/workspaces.spec.js (MANDART-WEB)
// ============================================================
// Updated: 2026-11-30
//
// WHAT: Verify creative workspace navigation.
//
// WHY: Allow visitors to move between creative activities
//      without losing their current artwork.
//
// REQ: Preserve one shared artwork canvas.
// REQ: Workspace navigation MUST NOT change the artwork.
// REQ: Exactly one editing workspace is active at a time.
// ============================================================

import { test, expect } from "@playwright/test";

import {
  openArtwork,
  getArtworkSnapshot,
  waitForArtwork,
} from "./helpers/artwork.js";

const WORKSPACES = [
  {
    button: "workspaceColor",
    panel: "colorEditor",
  },
  {
    button: "workspaceExplore",
    panel: "exploreEditor",
  },
  {
    button: "workspaceCollection",
    panel: "collectionEditor",
  },
];

test("workspace navigation preserves the shared artwork", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  for (const selected of WORKSPACES) {
    await page.locator(`#${selected.button}`).click();

    for (const workspace of WORKSPACES) {
      const active = workspace.button === selected.button;

      await expect(
        page.locator(`#${workspace.button}`),
      ).toHaveAttribute("aria-pressed", String(active));

      const panel = page.locator(`#${workspace.panel}`);

      if (active) {
        await expect(panel).toBeVisible();
      } else {
        await expect(panel).toBeHidden();
      }
    }

    await expect(page.locator("#canvas")).toBeVisible();

    await expect(
      page.locator("#canvas"),
    ).toHaveCount(1);

    expect(
      await getArtworkSnapshot(page),
    ).toEqual(original);
  }
});

test("workspace navigation preserves artistic changes", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);

  await page.locator("#mandColorPicker").fill("#ff0000");

  const recolored = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  await page.locator("#workspaceExplore").click();
  await page.locator("#workspaceCollection").click();
  await page.locator("#workspaceColor").click();

  await expect(
    page.locator("#mandColorPicker"),
  ).toHaveValue("#ff0000");

  expect(
    await getArtworkSnapshot(page),
  ).toEqual(recolored);
});
