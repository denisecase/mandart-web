// ============================================================
// services/actions-collection.js
// ============================================================
//
// WHAT: Personal artwork collection operations.
// WHY: Connect application state to durable local storage.
//
// REQ: Save independent artistic and mathematical snapshots.
// REQ: Reuse the portable MandArt serialization contract.
// REQ: Preserve palette editing metadata and provenance.
// REQ: Ensure thumbnails correspond to saved picture inputs.
// REQ: Preserve current application state and artistic history.
// REQ: Create a new identity for every new creation.
// REQ: Report success only after database commitment.
// REQ: Propagate storage failures.
//
// OBS: Saving a creation does not change the active artwork.
// ============================================================

import { getState } from "../state/state-all.js";

import {
  getShapeState,
} from "../state/state-shape-inputs.js";

import {
  getColorState,
} from "../state/state-color-inputs.js";

import {
  getPaletteLocks,
} from "../state/state-palette-locks.js";

import {
  getLastRenderedInputs,
} from "../render/render-canvas.js";

import {
  convertMandArtInputsToValidMandartFormat,
} from "./save-mandart-file.js";

import {
  createArtworkThumbnail,
} from "./thumbnail-artwork.js";

import {
  openCollection,
} from "./storage-collection.js";

import {
  normalizeCollectionName,
} from "../models/CollectionEntry.js";

/**
 * Compare nested rendering input values exactly.
 *
 * REQ: Preserve numerical precision and signed zero.
 */
function sameValues(first, second) {
  if (Object.is(first, second)) {
    return true;
  }

  if (
    first === null ||
    second === null ||
    typeof first !== "object" ||
    typeof second !== "object" ||
    Array.isArray(first) !== Array.isArray(second)
  ) {
    return false;
  }

  const firstKeys = Object.keys(first);
  const secondKeys = Object.keys(second);

  return (
    firstKeys.length === secondKeys.length &&
    firstKeys.every(
      (key) =>
        Object.hasOwn(second, key) &&
        sameValues(first[key], second[key]),
    )
  );
}

/**
 * Determine whether the displayed artwork corresponds
 * to the supplied mathematical and artistic inputs.
 */
function matchesRenderedArtwork(shape, color) {
  const rendered = getLastRenderedInputs();

  return (
    rendered !== null &&
    sameValues(rendered.shape, shape) &&
    sameValues(rendered.color, color)
  );
}

/**
 * Determine whether the current artwork can be saved
 * with a corresponding rendered thumbnail.
 */
export function canSaveCurrentArtwork() {
  const container = document.getElementById(
    "canvasContainer",
  );

  const canvas = document.getElementById("canvas");

  const shape = getShapeState();
  const color = getColorState();

  return (
    canvas !== null &&
    container?.getAttribute("aria-busy") === "false" &&
    canvas.width === shape.image_width &&
    canvas.height === shape.image_height &&
    !canvas.classList.contains("viewport-panning") &&
    !canvas.classList.contains("viewport-zooming") &&
    !canvas.classList.contains("viewport-render-pending") &&
    color.hues.length > 0 &&
    matchesRenderedArtwork(shape, color)
  );
}

/**
 * Save the current artwork as a new collection creation.
 *
 * REQ: Capture all inputs and source pixels before yielding
 *      to asynchronous thumbnail encoding or storage.
 *
 * @param {string} name - User-defined creation name.
 * @returns {Promise<Object>} Committed collection entry.
 */
export async function saveCurrentArtworkToCollection(name) {
  const normalizedName =
    normalizeCollectionName(name);

  if (!canSaveCurrentArtwork()) {
    throw new Error(
      "Wait for the current artwork to finish rendering.",
    );
  }

  const state = getState();

  const picture =
    convertMandArtInputsToValidMandartFormat(state);

  const paletteLocks = getPaletteLocks();

  const source = state.file.source;
  const sourceName = state.file.currentFilename;

  // REQ: Record creation time at snapshot capture.
  const createdAt = new Date().toISOString();

  // WHY: This function copies the pixels synchronously.
  //      Subsequent application changes cannot alter them.
  const thumbnail = await createArtworkThumbnail(
    document.getElementById("canvas"),
  );

  const collection = await openCollection();

  try {
    return await collection.add({
      name: normalizedName,

      createdAt,
      updatedAt: createdAt,

      source,
      sourceName,

      picture,
      paletteLocks,
      thumbnail,
    });
  } finally {
    collection.close();
  }
}

/**
 * Return the number of saved personal creations.
 */
export async function countCollectionCreations() {
  const collection = await openCollection();

  try {
    return await collection.count();
  } finally {
    collection.close();
  }
}