// ============================================================
// services/format-collection-backup.js
// ============================================================
//
// WHAT: Portable personal artwork collection backup format.
// WHY: Preserve and transfer collections independently of
//      browser profiles and storage implementations.
//
// REQ: Use an explicitly versioned portable format.
// REQ: Preserve collection and picture identities.
// REQ: Preserve mathematical precision and signed zero.
// REQ: Preserve provenance and editing metadata.
// REQ: Encode binary thumbnails for JSON portability.
// REQ: Validate complete backups before persistence.
// REQ: Reject duplicate collection identities.
// REQ: Reject unsupported backup versions.
// REQ: Do not access application state or IndexedDB.
//
// OBS: Backup format version and database schema version
//      are independent.
// ============================================================

import {
  createCollectionEntry,
  COLLECTION_ENTRY_VERSION,
} from "../models/CollectionEntry.js";

export const COLLECTION_BACKUP_FORMAT =
  "mandart-collection";

export const COLLECTION_BACKUP_VERSION = 1;

export const MAX_BACKUP_BYTES =
  100 * 1024 * 1024;

export const MAX_THUMBNAIL_BYTES =
  1024 * 1024;

const SUPPORTED_THUMBNAIL_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

/**
 * Encode a thumbnail Blob for portable JSON storage.
 */
async function encodeThumbnail(thumbnail) {
  if (thumbnail === null) {
    return null;
  }

  if (
    !SUPPORTED_THUMBNAIL_TYPES.has(thumbnail.type) ||
    thumbnail.size > MAX_THUMBNAIL_BYTES
  ) {
    throw new RangeError(
      "Unsupported backup thumbnail.",
    );
  }

  const bytes = new Uint8Array(
    await thumbnail.arrayBuffer(),
  );

  // WHY: Avoid spreading potentially large byte arrays
  //      into a single function call.
  const chunks = [];

  for (
    let offset = 0;
    offset < bytes.length;
    offset += 8192
  ) {
    chunks.push(
      String.fromCharCode(
        ...bytes.subarray(
          offset,
          offset + 8192,
        ),
      ),
    );
  }

  return {
    type: thumbnail.type,
    base64: btoa(chunks.join("")),
  };
}

/**
 * Decode a portable thumbnail representation.
 */
function decodeThumbnail(thumbnail) {
  if (thumbnail === null) {
    return null;
  }

  if (
    !thumbnail ||
    !SUPPORTED_THUMBNAIL_TYPES.has(thumbnail.type) ||
    typeof thumbnail.base64 !== "string" ||
    thumbnail.base64.length === 0 ||
    thumbnail.base64.length >
      Math.ceil(MAX_THUMBNAIL_BYTES / 3) * 4
  ) {
    throw new TypeError(
      "Invalid backup thumbnail.",
    );
  }

  let binary;

  try {
    binary = atob(thumbnail.base64);
  } catch {
    throw new TypeError(
      "Invalid thumbnail encoding.",
    );
  }

  if (
    binary.length === 0 ||
    binary.length > MAX_THUMBNAIL_BYTES
  ) {
    throw new RangeError(
      "Invalid backup thumbnail size.",
    );
  }

  return new Blob(
    [
      Uint8Array.from(
        binary,
        (character) => character.charCodeAt(0),
      ),
    ],
    {
      type: thumbnail.type,
    },
  );
}

/**
 * Identify negative zero values in a picture definition.
 *
 * OBS: Paths contain individual property names or array indices.
 * WHY: JSON serialization otherwise loses the sign of zero.
 */
function findNegativeZeroPaths(value, path = [], paths = []) {
  if (Object.is(value, -0)) {
    paths.push([...path]);

    return paths;
  }

  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      findNegativeZeroPaths(
        value[key],
        [...path, key],
        paths,
      );
    }
  }

  return paths;
}

/**
 * Restore negative zero at explicitly recorded locations.
 *
 * REQ: Modify existing own properties only.
 * REQ: Reject malformed or unsafe property paths.
 */
function restoreNegativeZeroPaths(picture, paths) {
  if (!Array.isArray(paths)) {
    throw new TypeError(
      "Invalid numerical precision metadata.",
    );
  }

  for (const path of paths) {
    if (
      !Array.isArray(path) ||
      path.length === 0
    ) {
      throw new TypeError(
        "Invalid numerical precision path.",
      );
    }

    let parent = picture;

    for (let index = 0; index < path.length; index++) {
      const key = path[index];

      if (
        typeof key !== "string" ||
        [
          "__proto__",
          "prototype",
          "constructor",
        ].includes(key) ||
        parent === null ||
        typeof parent !== "object" ||
        !Object.hasOwn(parent, key)
      ) {
        throw new TypeError(
          "Invalid numerical precision path.",
        );
      }

      if (index === path.length - 1) {
        if (parent[key] !== 0) {
          throw new TypeError(
            "Invalid numerical precision value.",
          );
        }

        parent[key] = -0;
      } else {
        parent = parent[key];
      }
    }
  }
}

/**
 * Validate uniqueness of collection identities.
 */
function validateUniqueIdentities(entries) {
  const identities = new Set();

  for (const entry of entries) {
    if (identities.has(entry.id)) {
      throw new RangeError(
        "Backup contains duplicate collection identities.",
      );
    }

    identities.add(entry.id);
  }
}

/**
 * Serialize validated collection records as portable JSON.
 *
 * @param {Object[]} records - Personal collection records.
 * @returns {Promise<string>} Portable backup JSON.
 */
export async function serializeCollectionBackup(records) {
  if (!Array.isArray(records)) {
    throw new TypeError(
      "Collection records must be an array.",
    );
  }

  const entries = records.map(
    (record) => createCollectionEntry(record),
  );

  validateUniqueIdentities(entries);

  const creations = [];

  for (const entry of entries) {
    creations.push({
      ...entry,

      negativeZeroPaths:
        findNegativeZeroPaths(entry.picture),

      thumbnail: await encodeThumbnail(
        entry.thumbnail,
      ),
    });
  }

  const json = JSON.stringify(
    {
      format: COLLECTION_BACKUP_FORMAT,
      version: COLLECTION_BACKUP_VERSION,

      exportedAt: new Date().toISOString(),

      creations,
    },
    null,
    2,
  );

  if (new Blob([json]).size > MAX_BACKUP_BYTES) {
    throw new RangeError(
      "Collection backup exceeds the supported file size.",
    );
  }

  return json;
}

/**
 * Parse a portable collection backup.
 *
 * REQ: Validate every record before returning any records.
 * REQ: Restore binary thumbnail data.
 * REQ: Preserve existing identities and timestamps.
 *
 * @param {string} json - Portable backup JSON.
 * @returns {Object[]} Validated collection records.
 */
export function parseCollectionBackup(json) {
  if (
    typeof json !== "string" ||
    json.trim() === ""
  ) {
    throw new TypeError(
      "Collection backup is empty.",
    );
  }

  if (new Blob([json]).size > MAX_BACKUP_BYTES) {
    throw new RangeError(
      "Collection backup exceeds the supported file size.",
    );
  }

  let backup;

  try {
    backup = JSON.parse(json);
  } catch {
    throw new TypeError(
      "Collection backup contains invalid JSON.",
    );
  }

  if (
    !backup ||
    backup.format !== COLLECTION_BACKUP_FORMAT
  ) {
    throw new TypeError(
      "Not a MandArt collection backup.",
    );
  }

  if (
    backup.version !== COLLECTION_BACKUP_VERSION
  ) {
    throw new RangeError(
      "Unsupported collection backup version.",
    );
  }

  if (!Array.isArray(backup.creations)) {
    throw new TypeError(
      "Invalid collection backup records.",
    );
  }

  const entries = backup.creations.map((record) => {
    // REQ: A backup must preserve identities and timestamps.
    //      Missing metadata must not generate new identities.
    if (
      !record ||
      typeof record.id !== "string" ||
      typeof record.createdAt !== "string" ||
      typeof record.updatedAt !== "string" ||
      record.schemaVersion !== COLLECTION_ENTRY_VERSION ||
      !Array.isArray(record.paletteLocks)
    ) {
      throw new TypeError(
        "Incomplete collection backup record.",
      );
    }

    const picture = structuredClone(
      record.picture,
    );

    restoreNegativeZeroPaths(
      picture,
      record.negativeZeroPaths,
    );

    return createCollectionEntry({
      ...record,

      picture,

      thumbnail: decodeThumbnail(
        record.thumbnail,
      ),
    });
  });

  validateUniqueIdentities(entries);

  return entries;
}