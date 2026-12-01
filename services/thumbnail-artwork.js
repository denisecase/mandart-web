// ============================================================
// services/thumbnail-artwork.js
// ============================================================
//
// WHAT: Generate compact artwork thumbnails.
// WHY: Support fast personal collection browsing.
//
// REQ: Preserve artwork orientation and aspect ratio.
// REQ: Preserve original canvas pixels and dimensions.
// REQ: Do not enlarge small source images.
// REQ: Do not invoke the mathematical engine.
// REQ: Capture source pixels before asynchronous encoding.
// REQ: Return binary image data suitable for IndexedDB.
//
// OBS: CSS display transformations do not affect drawImage.
// ============================================================

export const DEFAULT_THUMBNAIL_SIZE = 256;

/**
 * Calculate proportional thumbnail dimensions.
 *
 * @param {number} width - Source image width.
 * @param {number} height - Source image height.
 * @param {number} maxSize - Maximum thumbnail dimension.
 * @returns {Object} Thumbnail dimensions.
 */
export function getThumbnailDimensions(
  width,
  height,
  maxSize = DEFAULT_THUMBNAIL_SIZE,
) {
  if (
    ![width, height, maxSize].every(
      (value) =>
        Number.isSafeInteger(value) && value > 0,
    )
  ) {
    throw new RangeError(
      "Invalid thumbnail dimensions.",
    );
  }

  const factor = Math.min(
    1,
    maxSize / Math.max(width, height),
  );

  return {
    width: Math.max(
      1,
      Math.round(width * factor),
    ),

    height: Math.max(
      1,
      Math.round(height * factor),
    ),
  };
}

/**
 * Capture the currently rendered artwork as a PNG thumbnail.
 *
 * REQ: Copy pixels synchronously before asynchronous encoding.
 *
 * @param {HTMLCanvasElement} canvas - Source artwork.
 * @param {number} maxSize - Maximum thumbnail dimension.
 * @returns {Promise<Blob>} Encoded PNG thumbnail.
 */
export function createArtworkThumbnail(
  canvas,
  maxSize = DEFAULT_THUMBNAIL_SIZE,
) {
  if (!canvas) {
    throw new TypeError(
      "Artwork canvas is unavailable.",
    );
  }

  const dimensions = getThumbnailDimensions(
    canvas.width,
    canvas.height,
    maxSize,
  );

  const thumbnail =
    document.createElement("canvas");

  thumbnail.width = dimensions.width;
  thumbnail.height = dimensions.height;

  const context = thumbnail.getContext("2d");

  if (!context) {
    throw new Error(
      "Unable to initialize thumbnail canvas.",
    );
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  context.drawImage(
    canvas,

    0,
    0,
    dimensions.width,
    dimensions.height,
  );

  return new Promise((resolve, reject) => {
    thumbnail.toBlob((blob) => {
      if (!blob || blob.size === 0) {
        reject(
          new Error("Unable to encode artwork thumbnail."),
        );

        return;
      }

      resolve(blob);
    }, "image/png");
  });
}