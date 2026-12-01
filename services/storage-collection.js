// ============================================================
// services/storage-collection.js
// ============================================================
//
// WHAT: Persistent personal artwork collection repository.
// WHY: Separate durable artwork storage from UI and rendering.
//
// REQ: Use a versioned IndexedDB schema.
// REQ: Preserve stable collection identities.
// REQ: Reject duplicate identities during creation.
// REQ: Support listing, retrieval, replacement, and deletion.
// REQ: Validate records before persistence.
// REQ: Never implicitly delete existing user creations.
// REQ: Never mix personal artwork with evictable caches.
// REQ: Propagate storage errors to callers.
// REQ: Do not access application state or rendering services.
//
// OBS: Separate creations may share the same artwork name.
// OBS: Database version and record version are independent.
// ============================================================

import {
  createCollectionEntry,
  normalizeCollectionName,
} from "../models/CollectionEntry.js";

import {
  openIndexedDatabase,
  runIndexedRequest,
  modifyIndexedRecord,
} from "./storage-indexeddb.js";

export const COLLECTION_DATABASE_NAME = "mandart-collection";

export const COLLECTION_DATABASE_VERSION = 1;

export const COLLECTION_STORE_NAME = "creations";

/**
 * Create or migrate the personal collection schema.
 */
function upgradeCollectionDatabase({ database, oldVersion }) {
  if (oldVersion < 1) {
    const store = database.createObjectStore(COLLECTION_STORE_NAME, {
      keyPath: "id",
    });

    store.createIndex("createdAt", "createdAt", { unique: false });

    store.createIndex("updatedAt", "updatedAt", { unique: false });

    store.createIndex("name", "name", { unique: false });
  }
}

/**
 * Validate a collection record identity.
 */
function validateId(id) {
  if (typeof id !== "string" || id.trim() === "") {
    throw new TypeError("Invalid collection identity.");
  }
}

/**
 * Open a personal artwork collection repository.
 *
 * @param {Object} options - Optional database overrides.
 * @returns {Promise<Object>} Collection repository.
 */
export async function openCollection({
  name = COLLECTION_DATABASE_NAME,
  factory = globalThis.indexedDB,
} = {}) {
  const database = await openIndexedDatabase({
    name,
    version: COLLECTION_DATABASE_VERSION,
    upgrade: upgradeCollectionDatabase,
    factory,
  });

  let closed = false;

  function request(mode, operation) {
    if (closed) {
      return Promise.reject(new Error("Collection connection is closed."));
    }

    return runIndexedRequest(database, COLLECTION_STORE_NAME, mode, operation);
  }

  return {
    /**
     * Add a new creation.
     *
     * REQ: Never overwrite an existing identity.
     */
    async add(data) {
      const entry = createCollectionEntry(data);

      await request("readwrite", (store) => store.add(entry));

      return entry;
    },

    /**
     * Retrieve one creation by stable identity.
     */
    async get(id) {
      validateId(id);

      const entry = await request("readonly", (store) => store.get(id));

      return entry ?? null;
    },

    /**
     * List personal creations, most recently modified first.
     */
    async list() {
      const entries = await request("readonly", (store) => store.getAll());

      return entries.sort(
        (first, second) =>
          second.updatedAt.localeCompare(first.updatedAt) ||
          first.id.localeCompare(second.id),
      );
    },

    /**
     * Count personal creations.
     */
    async count() {
      return request("readonly", (store) => store.count());
    },

    /**
     * Store a complete record under its supplied identity.
     *
     * OBS: IndexedDB put has upsert semantics.
     * REQ: Higher-level collection actions must distinguish
     *      updating an existing creation from saving anew.
     */
    async put(data) {
      const entry = createCollectionEntry(data);

      await request("readwrite", (store) => store.put(entry));

      return entry;
    },

    /**
     * Merge validated portable collection records.
     *
     * REQ: Validate all records before opening a transaction.
     * REQ: Preserve existing records without replacement.
     * REQ: Commit all imported records atomically.
     * REQ: Report skipped identities explicitly.
     */
    async merge(records) {
      if (closed) {
        throw new Error("Collection connection is closed.");
      }

      if (!Array.isArray(records)) {
        throw new TypeError("Collection records must be an array.");
      }

      const entries = records.map((record) => createCollectionEntry(record));

      const identities = new Set(entries.map((entry) => entry.id));

      if (identities.size !== entries.length) {
        throw new RangeError("Duplicate collection identities.");
      }

      return new Promise((resolve, reject) => {
        const transaction = database.transaction(
          COLLECTION_STORE_NAME,
          "readwrite",
        );

        let imported = 0;
        let skipped = 0;
        let operationError = null;

        transaction.oncomplete = () => {
          resolve({
            imported,
            skipped,
          });
        };

        transaction.onabort = () => {
          reject(
            operationError ??
              transaction.error ??
              new Error("Collection import aborted."),
          );
        };

        transaction.onerror = (event) => {
          operationError ??= event.target.error ?? transaction.error;
        };

        try {
          const store = transaction.objectStore(COLLECTION_STORE_NAME);

          for (const entry of entries) {
            const request = store.getKey(entry.id);

            request.onsuccess = () => {
              try {
                if (request.result !== undefined) {
                  skipped++;

                  return;
                }

                const addition = store.add(entry);

                addition.onsuccess = () => {
                  imported++;
                };
              } catch (error) {
                operationError = error;

                transaction.abort();
              }
            };
          }
        } catch (error) {
          operationError = error;

          transaction.abort();
        }
      });
    },

    /**
     * Replace the artwork of an existing personal creation.
     *
     * REQ: Preserve collection and picture identity.
     * REQ: Preserve creation time and discovery provenance.
     * REQ: Reject updates to nonexistent records.
     * REQ: Never recreate a deleted creation.
     * REQ: Reject updates when the persisted record has changed.
     */
    async update(id, data, expectedUpdatedAt) {
      validateId(id);

      if (closed) {
        throw new Error("Collection connection is closed.");
      }

      return modifyIndexedRecord(
        database,
        COLLECTION_STORE_NAME,
        id,
        (entry) => {
          // WHY: Prevent stale edits in another browser tab
          //      from silently overwriting newer saved artwork.
          if (entry.updatedAt !== expectedUpdatedAt) {
            throw new DOMException(
              "Creation has changed since it was opened.",
              "InvalidStateError",
            );
          }

          return createCollectionEntry({
            ...entry,

            name: data.name,

            picture: {
              ...data.picture,
              id: entry.picture.id,
            },

            paletteLocks: data.paletteLocks,
            thumbnail: data.thumbnail,

            updatedAt: new Date(
              Math.max(Date.now(), Date.parse(entry.updatedAt) + 1),
            ).toISOString(),
          });
        },
      );
    },

    /**
     * Rename an existing creation without changing its artwork.
     *
     * REQ: Preserve identity, picture, locks, and thumbnail.
     * REQ: Modify the existing record atomically.
     * REQ: Never recreate a deleted record.
     */
    async rename(id, name, expectedUpdatedAt = null) {
      validateId(id);

      const normalizedName = normalizeCollectionName(name);

      if (closed) {
        throw new Error("Collection connection is closed.");
      }

      return modifyIndexedRecord(
        database,
        COLLECTION_STORE_NAME,
        id,
        (entry) => {
          if (
            expectedUpdatedAt !== null &&
            entry.updatedAt !== expectedUpdatedAt
          ) {
            throw new DOMException(
              "Creation has changed since it was opened.",
              "InvalidStateError",
            );
          }

          if (entry.name === normalizedName) {
            return entry;
          }

          return createCollectionEntry({
            ...entry,

            name: normalizedName,

            updatedAt: new Date(
              Math.max(Date.now(), Date.parse(entry.updatedAt) + 1),
            ).toISOString(),
          });
        },
      );
    },

    /**
     * Delete the explicitly identified creation.
     *
     * OBS: Deleting an absent identity is harmless.
     */
    async remove(id) {
      validateId(id);

      await request("readwrite", (store) => store.delete(id));
    },

    /**
     * Close this repository connection.
     */
    close() {
      if (closed) {
        return;
      }

      closed = true;

      database.close();
    },
  };
}
