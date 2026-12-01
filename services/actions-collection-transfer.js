// ============================================================
// services/actions-collection-transfer.js
// ============================================================
//
// WHAT: Personal artwork export and import operations.
// WHY: Preserve collections outside browser-local storage.
//
// REQ: Export existing portable MandArt picture definitions.
// REQ: Export complete versioned collection backups.
// REQ: Validate backup files before storage modification.
// REQ: Preserve existing collection records during import.
// REQ: Preserve the current working artwork and history.
// REQ: Do not invoke mathematical image generation.
//
// OBS: Standard MandArt files preserve picture definitions.
// OBS: Collection backups additionally preserve metadata
//      and binary thumbnails.
// ============================================================

import {
  openCollection,
} from "./storage-collection.js";

import {
  serializeCollectionBackup,
  parseCollectionBackup,
  MAX_BACKUP_BYTES,
} from "./format-collection-backup.js";

import {
  cleanFilename,
  downloadFile,
  getTimestampString,
} from "../utils/file-utils.js";

/**
 * Execute a collection transfer storage operation.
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
 * Create a safe portable artwork filename stem.
 */
function getArtworkFilename(name) {
  return (
    cleanFilename(name)
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 100) ||
    "mandart"
  );
}

/**
 * Export one saved picture definition.
 *
 * REQ: Export persisted artwork rather than current
 *      unsaved working inputs.
 */
export async function exportCollectionCreation(id) {
  const entry = await withCollection(
    (collection) => collection.get(id),
  );

  if (!entry) {
    throw new Error(
      "Creation no longer exists.",
    );
  }

  const filename =
    `${getArtworkFilename(entry.name)}.mandart`;

  const requested = downloadFile(
    entry.picture,
    filename,
  );

  if (!requested) {
    throw new Error(
      "Unable to export artwork.",
    );
  }

  return filename;
}

/**
 * Export a complete individual collection record.
 *
 * OBS: Uses the same versioned format as full backups.
 */
export async function exportCollectionCreationBackup(id) {
  const entry = await withCollection(
    (collection) => collection.get(id),
  );

  if (!entry) {
    throw new Error(
      "Creation no longer exists.",
    );
  }

  const json = await serializeCollectionBackup([
    entry,
  ]);

  const filename =
    `${getArtworkFilename(entry.name)}.mandart-collection.json`;

  if (!downloadFile(json, filename)) {
    throw new Error(
      "Unable to export creation backup.",
    );
  }

  return filename;
}

/**
 * Export all saved personal creations.
 */
export async function exportCollectionBackup() {
  const entries = await withCollection(
    (collection) => collection.list(),
  );

  const json =
    await serializeCollectionBackup(entries);

  const filename =
    `mandart-collection_${getTimestampString()}.mandart-collection.json`;

  if (!downloadFile(json, filename)) {
    throw new Error(
      "Unable to export collection backup.",
    );
  }

  return {
    filename,
    count: entries.length,
  };
}

/**
 * Import a portable collection backup.
 *
 * REQ: Reject invalid files before writing to IndexedDB.
 * REQ: Never overwrite an existing saved creation.
 *
 * @param {File} file - User-selected backup.
 * @returns {Promise<Object>} Committed import counts.
 */
export async function importCollectionBackup(file) {
  if (!(file instanceof Blob)) {
    throw new TypeError(
      "No collection backup was selected.",
    );
  }

  if (file.size > MAX_BACKUP_BYTES) {
    throw new RangeError(
      "Collection backup exceeds the supported file size.",
    );
  }

  const json = await file.text();

  const entries = parseCollectionBackup(json);

  return withCollection(
    (collection) => collection.merge(entries),
  );
}