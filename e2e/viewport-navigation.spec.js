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

  await expect(page.locator("#canvas")).toHaveClass(
    /viewport-navigation-enabled/,
  );

  return picture;
}

async function readCenter(page) {
  return {
    x: Number(await page.locator("#siteCenterX").inputValue()),

    y: Number(await page.locator("#siteCenterY").inputValue()),
  };
}

async function readPalette(page) {
  return page
    .locator("#hueList .color-picker")
    .evaluateAll((inputs) => inputs.map((input) => input.value));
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

  await page.mouse.move(x + delta.x, y + delta.y, { steps: 12 });

  return bounds;
}

// === DIRECT MATHEMATICAL PANNING ===

test("canvas drag commits mathematical center on release", async ({ page }) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const palette = await readPalette(page);

  const delta = { x: 40, y: 30 };

  const bounds = await beginDrag(page, delta);

  await expect(page.locator("#canvas")).toHaveClass(/viewport-panning/);

  // REQ: No mathematical update while dragging.
  expect(await readCenter(page)).toEqual(center);

  expect(await getArtworkSnapshot(page)).toEqual(original);

  await page.mouse.up();

  const expectedX =
    center.x - (delta.x * picture.imageWidth) / bounds.width / picture.scale;

  const expectedY =
    center.y + (delta.y * picture.imageHeight) / bounds.height / picture.scale;

  await expect
    .poll(async () => (await readCenter(page)).x)
    .toBeCloseTo(expectedX, 12);

  await expect
    .poll(async () => (await readCenter(page)).y)
    .toBeCloseTo(expectedY, 12);

  const moved = await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  expect(moved.width).toBe(original.width);
  expect(moved.height).toBe(original.height);

  expect(await readPalette(page)).toEqual(palette);

  await expect(page.locator("#siteScale")).toHaveValue(String(picture.scale));

  await expect(page.locator("#canvas")).not.toHaveClass(/viewport-panning/);

  await expect(page.locator("#canvas")).not.toHaveClass(
    /viewport-render-pending/,
  );

  await expect(page.locator("#canvas")).toHaveCSS("transform", "none");
});

test("Escape cancels canvas panning", async ({ page }) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await beginDrag(page, { x: 40, y: 30 });

  await expect(page.locator("#canvas")).toHaveClass(/viewport-panning/);

  await page.keyboard.press("Escape");
  await page.mouse.up();

  expect(await readCenter(page)).toEqual(center);

  expect(await getArtworkSnapshot(page)).toEqual(original);

  await expect(page.locator("#canvas")).toHaveCSS("transform", "none");
});

test("clicking canvas without dragging preserves artwork", async ({ page }) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await page.locator("#canvas").click();

  expect(await readCenter(page)).toEqual(center);

  expect(await getArtworkSnapshot(page)).toEqual(original);

  await expect(page.locator("#canvas")).toHaveCSS("transform", "none");
});

// === WORKSPACE ISOLATION ===

test("canvas navigation remains disabled in Color workspace", async ({
  page,
}) => {
  await openArtwork(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);

  await expect(page.locator("#canvas")).not.toHaveClass(
    /viewport-navigation-enabled/,
  );

  await beginDrag(page, { x: 40, y: 30 });

  await page.mouse.up();

  expect(await readCenter(page)).toEqual(center);

  expect(await getArtworkSnapshot(page)).toEqual(original);
});

test("switching workspace disables direct canvas navigation", async ({
  page,
}) => {
  await openExplore(page);

  await page.locator("#workspaceColor").click();

  await expect(page.locator("#canvas")).not.toHaveClass(
    /viewport-navigation-enabled/,
  );

  await expect(page.locator("#viewportNavigationInstructions")).toBeHidden();

  await page.locator("#workspaceExplore").click();

  await expect(page.locator("#canvas")).toHaveClass(
    /viewport-navigation-enabled/,
  );

  await expect(page.locator("#viewportNavigationInstructions")).toBeVisible();
});

// === ANCHORED WHEEL ZOOM ===

/**
 * Read the committed mathematical magnification.
 */
async function readScale(page) {
  return Number(await page.locator("#siteScale").inputValue());
}

/**
 * Determine the unrotated mathematical point beneath
 * a browser client position.
 *
 * OBS: The deterministic browser fixture has zero rotation.
 * REF: Historical MandArt pixel-center convention.
 */
function mathPoint(center, scale, picture, bounds, point) {
  const x = ((point.x - bounds.x) * picture.imageWidth) / bounds.width - 0.5;

  const y = ((point.y - bounds.y) * picture.imageHeight) / bounds.height - 0.5;

  return {
    x: center.x + (x - Math.floor(picture.imageWidth / 2)) / scale,

    y:
      center.y +
      (picture.imageHeight - 1 - y - Math.floor(picture.imageHeight / 2)) /
        scale,
  };
}

test("wheel zoom preserves mathematical point beneath pointer", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const scale = await readScale(page);
  const palette = await readPalette(page);

  const canvas = page.locator("#canvas");

  await canvas.scrollIntoViewIfNeeded();

  const bounds = await canvas.boundingBox();

  expect(bounds).not.toBeNull();

  const point = {
    x: Math.round(bounds.x + bounds.width * 0.7),
    y: Math.round(bounds.y + bounds.height * 0.3),
  };

  const anchor = mathPoint(center, scale, picture, bounds, point);

  await page.mouse.move(point.x, point.y);

  await page.mouse.wheel(0, -120);

  await expect.poll(() => readScale(page)).toBeGreaterThan(scale);

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });

  const nextCenter = await readCenter(page);
  const nextScale = await readScale(page);

  const nextAnchor = mathPoint(nextCenter, nextScale, picture, bounds, point);

  expect(nextAnchor.x).toBeCloseTo(anchor.x, 10);
  expect(nextAnchor.y).toBeCloseTo(anchor.y, 10);

  expect(await readPalette(page)).toEqual(palette);

  await expect(canvas).toHaveCSS("transform", "none");
});

test("wheel zoom out reduces magnification", async ({ page }) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const scale = await readScale(page);

  const canvas = page.locator("#canvas");

  await canvas.scrollIntoViewIfNeeded();

  const bounds = await canvas.boundingBox();

  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );

  await page.mouse.wheel(0, 120);

  await expect.poll(() => readScale(page)).toBeLessThan(scale);

  await waitForArtwork(page, {
    previousFingerprint: original.fingerprint,
  });
});

test("wheel events are grouped into one committed transformation", async ({
  page,
}) => {
  await openExplore(page);

  const scale = await readScale(page);

  // Dispatch a controlled burst within one browser task.
  // WHY: Avoid timing assumptions about automation latency.
  const duringPreview = await page.locator("#canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();

    for (let i = 0; i < 3; i++) {
      canvas.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: true,
          cancelable: true,

          deltaY: -40,
          deltaMode: 0,

          clientX: bounds.left + bounds.width / 2,
          clientY: bounds.top + bounds.height / 2,
        }),
      );
    }

    return Number(document.getElementById("siteScale").value);
  });

  // REQ: The wheel preview does not immediately commit.
  expect(duringPreview).toBe(scale);

  const expectedScale = scale * Math.exp(120 * 0.002);

  await expect.poll(() => readScale(page)).toBeCloseTo(expectedScale, 10);

  await waitForArtwork(page);

  await expect(page.locator("#canvas")).toHaveCSS("transform", "none");
});

test("Escape cancels an unfinished wheel zoom", async ({ page }) => {
  await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const scale = await readScale(page);

  await page.locator("#canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();

    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,

        deltaY: -120,

        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
      }),
    );

    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  // WHY: Allow the cancelled wheel completion interval
  //      to elapse before inspecting committed state.
  await page.waitForTimeout(250);

  expect(await readCenter(page)).toEqual(center);
  expect(await readScale(page)).toBe(scale);

  expect(await getArtworkSnapshot(page)).toEqual(original);
});

test("wheel does not change magnification in Color workspace", async ({
  page,
}) => {
  await openArtwork(page);

  const scale = await readScale(page);

  const prevented = await page.locator("#canvas").evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect();

    const event = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,

      deltaY: -120,

      clientX: bounds.left + bounds.width / 2,
      clientY: bounds.top + bounds.height / 2,
    });

    canvas.dispatchEvent(event);

    return event.defaultPrevented;
  });

  expect(prevented).toBe(false);
  expect(await readScale(page)).toBe(scale);
});

// === MULTI-POINTER PINCH ZOOM ===

/**
 * Send browser-level touch events through Chromium.
 *
 * WHY: Exercise real Pointer Events and pointer capture
 *      rather than dispatching synthetic pointer events.
 */
async function sendTouch(client, type, points) {
  await client.send("Input.dispatchTouchEvent", {
    type,

    touchPoints: points.map((point) => ({
      x: point.x,
      y: point.y,
      id: point.id,
    })),
  });
}

test("two-finger pinch commits anchored magnification", async ({ page }) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const scale = await readScale(page);

  const client = await page.context().newCDPSession(page);

  // REQ: Configure touch emulation before measuring
  //      browser layout and interaction coordinates.
  await client.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });

  const canvas = page.locator("#canvas");

  await canvas.scrollIntoViewIfNeeded();

  const bounds = await canvas.boundingBox();

  expect(bounds).not.toBeNull();

  const midpoint = {
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + bounds.height / 2),
  };

  const anchor = mathPoint(center, scale, picture, bounds, midpoint);

  try {
    await sendTouch(client, "touchStart", [
      { id: 1, x: midpoint.x - 20, y: midpoint.y },
      { id: 2, x: midpoint.x + 20, y: midpoint.y },
    ]);

    await sendTouch(client, "touchMove", [
      { id: 1, x: midpoint.x - 40, y: midpoint.y },
      { id: 2, x: midpoint.x + 40, y: midpoint.y },
    ]);

    await expect(canvas).toHaveClass(/viewport-zooming/);

    // REQ: No mathematical commitment during the pinch.
    expect(await readScale(page)).toBe(scale);
    expect(await readCenter(page)).toEqual(center);

    await sendTouch(client, "touchEnd", []);

    await expect.poll(() => readScale(page)).toBeCloseTo(scale * 2, 8);

    await waitForArtwork(page, {
      previousFingerprint: original.fingerprint,
    });

    const nextAnchor = mathPoint(
      await readCenter(page),
      await readScale(page),
      picture,
      bounds,
      midpoint,
    );

    expect(nextAnchor.x).toBeCloseTo(anchor.x, 8);
    expect(nextAnchor.y).toBeCloseTo(anchor.y, 8);

    await expect(canvas).toHaveCSS("transform", "none");
  } finally {
    await client.detach();
  }
});

test("pinch followed by one-finger pan remains one interaction", async ({
  page,
}) => {
  const picture = await openExplore(page);

  const original = await getArtworkSnapshot(page);
  const center = await readCenter(page);
  const scale = await readScale(page);

  const client = await page.context().newCDPSession(page);

  // REQ: Configure touch emulation before measuring
  //      browser layout and interaction coordinates.
  await client.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });

  const canvas = page.locator("#canvas");

  await canvas.scrollIntoViewIfNeeded();

  const bounds = await canvas.boundingBox();

  const midpoint = {
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + bounds.height / 2),
  };

  const anchor = mathPoint(center, scale, picture, bounds, midpoint);

  try {
    await sendTouch(client, "touchStart", [
      { id: 1, x: midpoint.x - 20, y: midpoint.y },
      { id: 2, x: midpoint.x + 20, y: midpoint.y },
    ]);

    await sendTouch(client, "touchMove", [
      { id: 1, x: midpoint.x - 40, y: midpoint.y },
      { id: 2, x: midpoint.x + 40, y: midpoint.y },
    ]);

    await expect(canvas).toHaveClass(/viewport-zooming/);

    // Release the second finger while retaining the first.
    // OBS: Chromium's default CDP implementation identifies
    //      the released touch by its supplied identifier.
    await sendTouch(client, "touchEnd", [
      { id: 2, x: midpoint.x + 40, y: midpoint.y },
    ]);

    // Continue panning with the first finger.
    await sendTouch(client, "touchMove", [
      {
        id: 1,
        x: midpoint.x - 20,
        y: midpoint.y + 10,
      },
    ]);

    // REQ: Releasing one finger must not commit.
    expect(await readScale(page)).toBe(scale);
    expect(await readCenter(page)).toEqual(center);

    await sendTouch(client, "touchEnd", []);

    await expect.poll(() => readScale(page)).toBeCloseTo(scale * 2, 8);

    await waitForArtwork(page, {
      previousFingerprint: original.fingerprint,
    });

    // The original midpoint should have moved by the
    // subsequent one-finger translation.
    const nextAnchor = mathPoint(
      await readCenter(page),
      await readScale(page),
      picture,
      bounds,
      {
        x: midpoint.x + 20,
        y: midpoint.y + 10,
      },
    );

    expect(nextAnchor.x).toBeCloseTo(anchor.x, 8);
    expect(nextAnchor.y).toBeCloseTo(anchor.y, 8);

    await expect(canvas).toHaveCSS("transform", "none");
  } finally {
    await client.detach();
  }
});
