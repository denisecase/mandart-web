// ============================================================
// models/CollectionEntry.js
// ============================================================
//
// WHAT: Persistent personal artwork collection record.
// WHY: Preserve independent artistic interpretations.
//
// REQ: Maintain stable collection identity.
// REQ: Preserve complete portable picture definitions.
// REQ: Preserve independent snapshots of mutable inputs.
// REQ: Preserve original discovery provenance.
// REQ: Support versioned storage records.
// REQ: Keep editing metadata separate from picture definitions.
// REQ: Store thumbnails as binary image data.
// REQ: Do not access application state or the DOM.
//
// OBS: Collection identity differs from discovery identity.
// OBS: Thumbnails are optional, regenerable representations.
// ============================================================

export const COLLECTION_ENTRY_VERSION = 1;

export const MAX_COLLECTION_NAME_LENGTH = 120;

/**
 * Validate and normalize a user-defined artwork name.
 */
export function normalizeCollectionName(name) {
  if (typeof name !== "string") {
    throw new TypeError("Artwork name must be a string.");
  }

  const normalized = name.trim();

  if (
    normalized.length === 0 ||
    normalized.length > MAX_COLLECTION_NAME_LENGTH
  ) {
    throw new RangeError(
      "Artwork name must contain 1 to 120 characters.",
    );
  }

  return normalized;
}

/**
 * Validate a collection timestamp.
 */
function validateTimestamp(value) {
  if (
    typeof value !== "string" ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new RangeError("Invalid collection timestamp.");
  }

  return new Date(value).toISOString();
}

/**
 * Validate the structure of a portable picture definition.
 *
 * OBS: Mathematical validation remains the responsibility
 *      of the existing MandArt input services.
 */
function validatePictureDefinition(picture) {
  if (
    !picture ||
    typeof picture !== "object" ||
    Array.isArray(picture)
  ) {
    throw new TypeError("Invalid picture definition.");
  }

  const requiredNumbers = [
    "imageWidth",
    "imageHeight",
    "iterationsMax",
    "scale",
    "xCenter",
    "yCenter",
    "theta",
    "rSqLimit",
    "mandPowerReal",
    "dFIterMin",
    "nBlocks",
    "spacingColorFar",
    "spacingColorNear",
    "yY",
  ];

  if (
    !requiredNumbers.every(
      (key) => Number.isFinite(picture[key]),
    )
  ) {
    throw new RangeError(
      "Picture definition contains invalid numerical inputs.",
    );
  }

  if (
    !Number.isInteger(picture.imageWidth) ||
    !Number.isInteger(picture.imageHeight) ||
    picture.imageWidth < 1 ||
    picture.imageHeight < 1 ||
    picture.scale <= 0
  ) {
    throw new RangeError(
      "Invalid picture dimensions or magnification.",
    );
  }

    // REQ: Match existing mathematical state validation.
  const U32_MAX = 4_294_967_295;
  const I32_MIN = -2_147_483_648;
  const I32_MAX = 2_147_483_647;

  if (
    picture.imageWidth > U32_MAX ||
    picture.imageHeight > U32_MAX ||
    picture.iterationsMax < 1 ||
    picture.rSqLimit <= 1 ||
    picture.dFIterMin < 0 ||
    !Number.isInteger(picture.mandPowerReal) ||
    picture.mandPowerReal < I32_MIN ||
    picture.mandPowerReal > I32_MAX
  ) {
    throw new RangeError(
      "Invalid mathematical picture parameters.",
    );
  }

  // REQ: Match existing artistic state validation.
  if (
    !Number.isInteger(picture.nBlocks) ||
    picture.nBlocks < 1 ||
    picture.nBlocks > U32_MAX ||
    picture.spacingColorFar <= 0 ||
    picture.spacingColorNear <= 0 ||
    picture.yY < 0 ||
    picture.yY > 1
  ) {
    throw new RangeError(
      "Invalid artistic picture parameters.",
    );
  }

  function validChannel(value) {
    return (
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 255
    );
  }

  if (
    !Array.isArray(picture.mandColor) ||
    picture.mandColor.length !== 3 ||
    !picture.mandColor.every(validChannel)
  ) {
    throw new RangeError("Invalid interior color.");
  }

  if (
    !Array.isArray(picture.hues) ||
    picture.hues.length === 0 ||
    !picture.hues.every(
      (hue, index) =>
        hue &&
        hue.num === index + 1 &&
        [hue.r, hue.g, hue.b].every(validChannel),
    )
  ) {
    throw new RangeError("Invalid exterior palette.");
  }
}

/**
 * Validate an optional thumbnail.
 */
function validateThumbnail(thumbnail) {
  if (thumbnail === null) {
    return;
  }

  if (
    !(thumbnail instanceof Blob) ||
    !thumbnail.type.startsWith("image/") ||
    thumbnail.size === 0
  ) {
    throw new TypeError("Invalid artwork thumbnail.");
  }
}

/**
 * Create an independent, validated collection record.
 *
 * @param {Object} data - Collection record inputs.
 * @returns {Object} Portable IndexedDB-compatible record.
 */
export function createCollectionEntry(data = {}) {
  const version =
    data.schemaVersion ?? COLLECTION_ENTRY_VERSION;

  if (version !== COLLECTION_ENTRY_VERSION) {
    throw new RangeError(
      `Unsupported collection record version: ${version}`,
    );
  }

  const id = data.id ?? globalThis.crypto.randomUUID();

  if (
    typeof id !== "string" ||
    id.trim() === ""
  ) {
    throw new TypeError("Invalid collection identity.");
  }

  const name = normalizeCollectionName(data.name);

  const now = new Date().toISOString();

  const createdAt = validateTimestamp(
    data.createdAt ?? now,
  );

  const updatedAt = validateTimestamp(
    data.updatedAt ?? createdAt,
  );

  if (updatedAt < createdAt) {
    throw new RangeError(
      "Modification precedes creation.",
    );
  }

  validatePictureDefinition(data.picture);

  const paletteLocks =
    data.paletteLocks ??
    data.picture.hues.map(() => false);

  if (
    !Array.isArray(paletteLocks) ||
    paletteLocks.length !== data.picture.hues.length ||
    !paletteLocks.every(
      (locked) => typeof locked === "boolean",
    )
  ) {
    throw new RangeError("Invalid palette lock metadata.");
  }

  const thumbnail = data.thumbnail ?? null;

  validateThumbnail(thumbnail);

  const source = data.source ?? null;

  if (
    source !== null &&
    typeof source !== "string"
  ) {
    throw new TypeError("Invalid artwork source.");
  }

  const sourceName = data.sourceName ?? null;

  if (
    sourceName !== null &&
    typeof sourceName !== "string"
  ) {
    throw new TypeError("Invalid source artwork name.");
  }

  return {
    schemaVersion: version,

    id,
    name,

    createdAt,
    updatedAt,

    source,
    sourceName,

    picture: structuredClone(data.picture),

    paletteLocks: [...paletteLocks],

    thumbnail,
  };
}