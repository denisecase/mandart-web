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

import { getState, updateState } from "../state/state-all.js";

import { getShapeState } from "../state/state-shape-inputs.js";

import { getColorState } from "../state/state-color-inputs.js";

import {
  getPaletteLocks,
  restorePaletteLocks,
} from "../state/state-palette-locks.js";

import { resetColorHistory } from "../state/state-color-history.js";

import { loadColorInputsFromState } from "./load-color-inputs-from-state.js";

import { eventBus } from "../utils/event-bus.js";

import { getLastRenderedInputs } from "../render/render-canvas.js";

import { convertMandArtInputsToValidMandartFormat } from "./save-mandart-file.js";

import { createArtworkThumbnail } from "./thumbnail-artwork.js";

import { openCollection } from "./storage-collection.js";

import {
  normalizeCollectionName,
  createCollectionEntry,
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
        Object.hasOwn(second, key) && sameValues(first[key], second[key]),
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
  const container = document.getElementById("canvasContainer");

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
  const normalizedName = normalizeCollectionName(name);

  if (!canSaveCurrentArtwork()) {
    throw new Error("Wait for the current artwork to finish rendering.");
  }

  const state = getState();

  const picture = convertMandArtInputsToValidMandartFormat(state);

  const paletteLocks = getPaletteLocks();

  // REQ: Preserve original discovery provenance when
  //      creating a new interpretation of saved artwork.
  const fromCollection = state.file.source === "collection";

  const source = fromCollection
    ? (state.file.lastLoaded?.source ?? null)
    : state.file.source;

  const sourceName = fromCollection
    ? (state.file.lastLoaded?.sourceName ?? null)
    : state.file.currentFilename;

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

// === COLLECTION MANAGEMENT ===

/**
 * Execute an operation against personal collection storage.
 *
 * REQ: Release the database connection after each operation.
 */
async function withCollection(operation) {
  const collection = await openCollection();

  try {
    return await operation(collection);
  } finally {
    collection.close();
  }
}

/**
 * Retrieve saved creations for gallery presentation.
 */
export function listCollectionCreations() {
  return withCollection((collection) => collection.list());
}

/**
 * Rename an existing personal creation.
 */
export function renameCollectionCreation(id, name) {
  return withCollection((collection) => collection.rename(id, name));
}

/**
 * Remove an explicitly selected personal creation.
 *
 * REQ: Do not modify the currently displayed artwork.
 */
export function deleteCollectionCreation(id) {
  return withCollection((collection) => collection.remove(id));
}

/**
 * Convert a validated portable collection picture into
 * authoritative application input values.
 *
 * WHY: Restore exact stored numerical and RGB values without
 *      unnecessary JSON serialization or engine conversion.
 *
 * REQ: Preserve mathematical precision and signed zero.
 * REQ: Preserve palette ordering.
 */
export function getCollectionPictureInputs(picture) {
  return {
    shape: {
      image_width: picture.imageWidth,
      image_height: picture.imageHeight,
      iterations_max: picture.iterationsMax,

      scale: picture.scale,
      x_center: picture.xCenter,
      y_center: picture.yCenter,
      theta: picture.theta,

      r_sq_limit: picture.rSqLimit,
      mand_power_real: picture.mandPowerReal,
      d_f_iter_min: picture.dFIterMin,
    },

    color: {
      n_blocks: picture.nBlocks,
      spacing_color_far: picture.spacingColorFar,
      spacing_color_near: picture.spacingColorNear,
      y_y_input: picture.yY,

      mand_color: [...picture.mandColor],

      hues: picture.hues.map(({ num, r, g, b }) => [num, r, g, b]),
    },
  };
}

/**
 * Open a saved creation as the current working artwork.
 *
 * REQ: Read and validate before modifying application state.
 * REQ: Restore mathematical and artistic inputs together.
 * REQ: Restore palette editing metadata.
 * REQ: Establish independent artistic history.
 * REQ: Do not fetch the original discovery.
 * REQ: Do not overwrite the saved creation.
 *
 * @param {string} id - Stable collection identity.
 * @returns {Promise<Object>} Opened collection entry.
 */
export async function openCollectionCreation(id) {
  const before = getState();

  const stored = await withCollection((collection) => collection.get(id));

  if (!stored) {
    throw new Error("Creation no longer exists.");
  }

  const entry = createCollectionEntry(stored);

  const { shape, color } = getCollectionPictureInputs(entry.picture);

  // REQ: Do not replace artwork that changed while
  //      the database retrieval was pending.
  const current = getState();

  if (
    !sameValues(before.shape, current.shape) ||
    !sameValues(before.color, current.color) ||
    !sameValues(before.file, current.file)
  ) {
    throw new Error("Current artwork changed while opening the creation.");
  }

  // REQ: Establish correct lock associations before
  //      artistic state subscribers receive the palette.
  const previousLocks = getPaletteLocks();

  restorePaletteLocks(entry.paletteLocks);

  const success = updateState({
    shape,
    color,

    file: {
      currentFilename: entry.name,
      source: "collection",

      lastLoadedJson: JSON.stringify(entry.picture),

      lastLoaded: {
        filename: entry.name,
        collectionId: entry.id,

        source: entry.source,
        sourceName: entry.sourceName,

        shapeInputs: structuredClone(shape),
        colorInputs: structuredClone(color),
      },

      selectedCatalogItem: null,
      isModified: false,
    },

    catalogSelection: null,
  });

  if (!success) {
    restorePaletteLocks(previousLocks);

    throw new Error("Unable to restore collection artwork.");
  }

  // REQ: Undo must not return to a different artwork.
  resetColorHistory();

  // WHY: Identical colors may have different lock metadata.
  eventBus.emit("palette-locks-changed");

  loadColorInputsFromState(getColorState());

  return entry;
}
