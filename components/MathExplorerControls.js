// ============================================================
// components/MathExplorerControls.js
// ============================================================
//
// WHAT: Interactive mathematical picture definition controls.
//
// WHY: Preserve the original MandArt mathematical exploration
//      experience while using the web application's worker.
//
// REF: SwiftUI TabFind
// REF: SwiftUI TabFindImageSize
// REF: SwiftUI TabFindImageCenter
// REF: SwiftUI TabFindScale
// REF: SwiftUI TabFindRotateAndMore
//
// REQ: Commit completed mathematical input changes.
// REQ: Preserve full available numerical precision.
// REQ: Never recalculate for incomplete numeric input.
// REQ: Update related mathematical parameters atomically.
// REQ: Preserve artistic colors during mathematical exploration.
// REQ: Reuse existing mathematical state and rendering wiring.
//
// OBS: The mathematical engine currently uses double precision.
// OBS: No separate Apply action is required.
// ============================================================

import {
  getShapeState,
  updateShapeState,
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

import { parseSiteNumber, zoomSiteScale } from "../utils/site-draft.js";
import {
  navigateViewport,
} from "../services/actions-viewport.js";
import { getRegionFromCoordinates } from "../utils/mandart-regions.js";

import { createMandArtMap } from "./MandArtMap.js";

// === CONTROL CONFIGURATION ===

// WHY: Retain the existing mathematical model property names.

const SITE_CONTROLS = [
  ["siteImageWidth", "image_width"],
  ["siteImageHeight", "image_height"],
  ["siteCenterX", "x_center"],
  ["siteCenterY", "y_center"],
  ["siteScale", "scale"],
  ["siteRotation", "theta"],
  ["siteIterations", "iterations_max"],
  ["siteEscapeRadiusSquared", "r_sq_limit"],
  ["siteExponent", "mand_power_real"],
  ["siteFractionalIterationMin", "d_f_iter_min"],
];

// WHY: Provide convenient mathematical increments without
//      restricting manually entered numerical precision.

const SITE_STEPS = Object.freeze({
  iterations_max: 100,
  theta: 1,
  r_sq_limit: 10,
  mand_power_real: 1,
  d_f_iter_min: 0.01,
});

// WHY: Match the original Swift custom zoom multiplier range.

const MIN_ZOOM_MULTIPLIER = 1.0001;
const MAX_ZOOM_MULTIPLIER = 10;
const DEFAULT_ZOOM_MULTIPLIER = 5;

// WHY: Protect browser memory when manually changing dimensions.
//      These are application resource limits, not Rust type limits.

const MAX_IMAGE_DIMENSION = 8192;
const MAX_IMAGE_PIXELS = 16_777_216;

// WHY: Avoid duplicate event listeners and subscriptions.

const initializedEditors = new WeakSet();

/**
 * Convert a numerical value to editable text without rounding.
 */
function formatSiteValue(value) {
  return Object.is(value, -0) ? "-0" : String(value);
}

/**
 * Initialize mathematical exploration controls.
 */
export function initMathExplorerControls() {
  const editor = document.getElementById("exploreEditor");

  if (!editor || initializedEditors.has(editor)) {
    return;
  }

  const fields = SITE_CONTROLS.map(([id, key]) => ({
    key,
    element: document.getElementById(id),
  }));

  if (fields.some(({ element }) => !element)) {
    console.warn("EXPLORE: Mathematical controls are missing.");
    return;
  }

  initializedEditors.add(editor);

  const status = document.getElementById("siteEditorStatus");

  const aspectRatio = document.getElementById("siteAspectRatio");

  const regionOutput = document.getElementById("siteRegion");

  const multiplierInput = document.getElementById("siteZoomMultiplier");

  const mapSection = document.getElementById("exploreMapSection");

  const mapContainer = document.getElementById("exploreMapContainer");

  let exploreMap = null;
  let zoomMultiplier = DEFAULT_ZOOM_MULTIPLIER;

  // WHY: Preserve unfinished numeric input during other updates.
  const editedFields = new Set();

  // === FEEDBACK ===

  function showStatus(message = "") {
    if (status) {
      status.textContent = message;
    }
  }

  // === MAP SYNCHRONIZATION ===

  /**
   * Display the current committed mathematical location.
   */
  function syncMap(shape) {
    if (!exploreMap) {
      return;
    }

    // REQ: Bruce's map describes the quadratic Mandelbrot set.
    if (shape.mand_power_real !== 2) {
      exploreMap.setMarker(null);
      exploreMap.setSelectedRegion(null);
      exploreMap.element.hidden = true;
      return;
    }

    exploreMap.element.hidden = false;

    exploreMap.setMarker({
      x: shape.x_center,
      y: shape.y_center,
    });

    exploreMap.setSelectedRegion(
      getRegionFromCoordinates(
        shape.x_center,
        shape.y_center,
        shape.mand_power_real,
      ),
    );
  }

  // === CONTROL SYNCHRONIZATION ===

  /**
   * Synchronize controls with committed mathematical state.
   */
  function sync(shape = getShapeState()) {
    for (const { key, element } of fields) {
      // WHY: Do not interrupt an unfinished numeric edit.
      if (editedFields.has(element)) {
        continue;
      }

      const value = formatSiteValue(shape[key]);

      if (element.value !== value) {
        element.value = value;
      }
    }

    if (aspectRatio) {
      // REF: Original Swift TabFindImageSize aspectRatio().
      const width = shape.image_width;
      const height = shape.image_height;

      aspectRatio.textContent = Math.max(
        height / width,
        width / height,
      ).toFixed(1);
    }

    if (regionOutput) {
      const region = getRegionFromCoordinates(
        shape.x_center,
        shape.y_center,
        shape.mand_power_real,
      );

      regionOutput.textContent =
        shape.mand_power_real !== 2
          ? "Not applicable to this exponent"
          : (region ?? "Outside map extent");
    }

    syncMap(shape);
  }

  // === MATHEMATICAL COMMIT ===

  /**
   * Commit a completed mathematical interaction.
   *
   * REQ: One interaction produces one atomic shape update.
   * REQ: Existing canvas wiring owns rendering.
   */
  function commit(updates) {
    const current = getShapeState();

    const changed = Object.entries(updates).some(
      ([key, value]) => !Object.is(current[key], value),
    );

    if (!changed) {
      sync(current);
      showStatus("");
      return true;
    }

    // WHY: Apply UI resource safeguards before resizing.
    //      Existing state validation enforces mathematical types.
    if (
      Object.hasOwn(updates, "image_width") ||
      Object.hasOwn(updates, "image_height")
    ) {
      const width = updates.image_width ?? current.image_width;

      const height = updates.image_height ?? current.image_height;

      if (
        width > MAX_IMAGE_DIMENSION ||
        height > MAX_IMAGE_DIMENSION ||
        width * height > MAX_IMAGE_PIXELS
      ) {
        showStatus("Picture size exceeds the browser editing limit.");

        return false;
      }
    }

    if (!updateShapeState(updates)) {
      showStatus("Invalid mathematical input.");
      return false;
    }

    sync();
    showStatus("Mathematical inputs updated.");

    return true;
  }

  // === DELAYED NUMERIC ENTRY ===

  /**
   * Commit one completed numeric field.
   *
   * REF: Original Swift DelayedTextFieldDouble and
   *      DelayedTextFieldInt.
   */
  function commitField(key, element) {
    editedFields.delete(element);

    const value = parseSiteNumber(element.value);

    if (value === null || !commit({ [key]: value })) {
      element.setAttribute("aria-invalid", "true");

      if (value === null) {
        showStatus("Enter a valid finite number.");
      }

      return;
    }

    element.removeAttribute("aria-invalid");
  }

  /**
   * Increment a committed mathematical parameter.
   *
   * REQ: Preserve full numerical precision.
   * REQ: Reuse centralized validation and rendering.
   */
  function stepField(key, element, direction) {
    const step = SITE_STEPS[key];

    if (step === undefined) {
      return;
    }

    const current = getShapeState()[key];
    const next = current + direction * step;

    editedFields.delete(element);

    if (commit({ [key]: next })) {
      element.removeAttribute("aria-invalid");
    }
  }

  for (const { key, element } of fields) {
    if (Object.hasOwn(SITE_STEPS, key)) {
      const controls = document.createElement("div");
      controls.className = "site-step-controls";

      const label =
        element.closest("label")?.querySelector("span")?.textContent ?? key;

      function makeStepButton(direction) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = direction < 0 ? "-" : "+";

        button.setAttribute(
          "aria-label",
          `${direction < 0 ? "Decrease" : "Increase"} ${label}`,
        );

        button.addEventListener("click", () => {
          stepField(key, element, direction);
        });

        return button;
      }

      const originalLabel = element.closest("label");
      const fieldContainer = document.createElement("div");

      fieldContainer.className = "site-field";

      originalLabel.htmlFor = element.id;
      originalLabel.classList.remove("site-field");
      originalLabel.replaceWith(fieldContainer);

      fieldContainer.append(originalLabel, controls);

      controls.append(makeStepButton(-1), element, makeStepButton(1));
    }

    element.addEventListener("input", () => {
      editedFields.add(element);
      element.removeAttribute("aria-invalid");
      showStatus("");
    });

    element.addEventListener("change", () => {
      commitField(key, element);
    });

    element.addEventListener("keydown", (event) => {
      if (
        Object.hasOwn(SITE_STEPS, key) &&
        ["ArrowUp", "ArrowDown"].includes(event.key)
      ) {
        event.preventDefault();

        stepField(key, element, event.key === "ArrowUp" ? 1 : -1);

        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        commitField(key, element);
      }

      if (event.key === "Escape") {
        event.preventDefault();

        editedFields.delete(element);
        element.removeAttribute("aria-invalid");

        element.value = formatSiteValue(getShapeState()[key]);

        showStatus("");
      }
    });
  }
  
  // === DIRECTIONAL NAVIGATION ===

  /**
   * Navigate relative to the visible mathematical viewport.
   *
   * REQ: Respect magnification and picture rotation.
   * REQ: Update both center coordinates atomically.
   * REQ: Preserve artistic inputs.
   * REQ: Existing state subscriptions own rendering.
   */
  function navigate(direction) {
    const fractionInput = document.getElementById(
      "siteMovementFraction",
    );

    const fraction = Number(fractionInput?.value ?? 0.1);

    if (!navigateViewport(direction, fraction)) {
      showStatus("Movement exceeds numerical limits.");
      return;
    }

    sync();

    showStatus("Mathematical center updated.");
  }

  const directionControls = [
    ["siteMoveUp", "up"],
    ["siteMoveLeft", "left"],
    ["siteMoveRight", "right"],
    ["siteMoveDown", "down"],
  ];

  for (const [id, direction] of directionControls) {
    document
      .getElementById(id)
      ?.addEventListener("click", () => navigate(direction));
  }

  // === MAGNIFICATION ===

  /**
   * Validate the custom zoom multiplier.
   *
   * OBS: The multiplier is an interaction preference,
   *      not a mathematical picture parameter.
   */
  function updateZoomMultiplier() {
    if (!multiplierInput) {
      return false;
    }

    const value = parseSiteNumber(multiplierInput.value);

    if (
      value === null ||
      value < MIN_ZOOM_MULTIPLIER ||
      value > MAX_ZOOM_MULTIPLIER
    ) {
      multiplierInput.setAttribute("aria-invalid", "true");

      showStatus("Custom zoom must be between 1.0001 and 10.");

      return false;
    }

    zoomMultiplier = value;

    multiplierInput.removeAttribute("aria-invalid");
    showStatus("");

    return true;
  }

  multiplierInput?.addEventListener("change", updateZoomMultiplier);

  multiplierInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      updateZoomMultiplier();
    }

    if (event.key === "Escape") {
      multiplierInput.value = String(zoomMultiplier);
      multiplierInput.removeAttribute("aria-invalid");
      showStatus("");
    }
  });

  /**
   * Zoom using the current committed magnification.
   */
  function zoom(multiplier, direction) {
    const shape = getShapeState();

    const nextScale = zoomSiteScale(
      formatSiteValue(shape.scale),
      multiplier,
      direction,
    );

    if (nextScale === null) {
      showStatus("Magnification exceeds numerical limits.");
      return;
    }

    commit({
      scale: Number(nextScale),
    });
  }

  document
    .getElementById("siteZoomIn")
    ?.addEventListener("click", () => zoom(2, "in"));

  document
    .getElementById("siteZoomOut")
    ?.addEventListener("click", () => zoom(2, "out"));

  document.getElementById("siteCustomZoomIn")?.addEventListener("click", () => {
    if (updateZoomMultiplier()) {
      zoom(zoomMultiplier, "in");
    }
  });

  document
    .getElementById("siteCustomZoomOut")
    ?.addEventListener("click", () => {
      if (updateZoomMultiplier()) {
        zoom(zoomMultiplier, "out");
      }
    });

  // === INTERACTIVE MATHEMATICAL MAP ===

  mapSection?.addEventListener("toggle", () => {
    if (!mapSection.open || !mapContainer) {
      return;
    }

    if (!exploreMap) {
      exploreMap = createMandArtMap({
        mode: "explore",

        // REQ: Selecting a new center updates X and Y together.
        onCoordinateSelect: ({ x, y }) => {
          if (getShapeState().mand_power_real !== 2) {
            return;
          }

          commit({
            x_center: x,
            y_center: y,
          });

          sync();
        },
      });

      mapContainer.appendChild(exploreMap.element);
    }

    syncMap(getShapeState());
  });

  // === INITIALIZATION ===

  subscribeToShapeState(sync);

  sync();
}
