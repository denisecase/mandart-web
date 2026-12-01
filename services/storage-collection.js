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
     * Rename an existing creation without changing its artwork.
     *
     * REQ: Preserve identity, picture, locks, and thumbnail.
     * REQ: Modify the existing record atomically.
     * REQ: Never recreate a deleted record.
     */
    async rename(id, name) {
      validateId(id);

      const normalizedName =
        normalizeCollectionName(name);

      if (closed) {
        throw new Error(
          "Collection connection is closed.",
        );
      }

      return modifyIndexedRecord(
        database,
        COLLECTION_STORE_NAME,
        id,
        (entry) => {
          if (entry.name === normalizedName) {
            return entry;
          }

          return createCollectionEntry({
            ...entry,

            name: normalizedName,

            updatedAt: new Date(
              Math.max(
                Date.now(),
                Date.parse(entry.updatedAt),
              ),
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
