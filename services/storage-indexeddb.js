// ============================================================
// services/storage-indexeddb.js
// ============================================================
//
// WHAT: General-purpose IndexedDB access infrastructure.
// WHY: Support reliable browser-local persistent storage.
//
// REQ: Expose asynchronous database opening.
// REQ: Support explicit schema migrations.
// REQ: Report blocked database upgrades.
// REQ: Close connections when database versions change.
// REQ: Resolve operations only after transaction completion.
// REQ: Propagate database and transaction failures.
// REQ: Do not silently discard persistent user data.
// REQ: Do not contain application-specific storage rules.
//
// OBS: IndexedDB transactions may fail after an individual
//      request has reported success.
// ============================================================

/**
 * Open a versioned IndexedDB database.
 *
 * @param {Object} options - Database configuration.
 * @returns {Promise<IDBDatabase>} Open database connection.
 */
export function openIndexedDatabase({
  name,
  version,
  upgrade,
  factory = globalThis.indexedDB,
}) {
  return new Promise((resolve, reject) => {
    if (!factory) {
      reject(
        new Error("IndexedDB is unavailable."),
      );

      return;
    }

    const request = factory.open(name, version);

    let blocked = false;
    let upgradeError = null;

    request.onupgradeneeded = (event) => {
      try {
        upgrade?.({
          database: request.result,
          transaction: request.transaction,

          oldVersion: event.oldVersion,
          newVersion: event.newVersion,
        });
      } catch (error) {
        upgradeError = error;

        request.transaction.abort();
      }
    };

    request.onerror = () => {
      reject(
        upgradeError ??
        request.error ??
        new Error("Unable to open database."),
      );
    };

    request.onblocked = () => {
      blocked = true;

      reject(
        new Error(
          "Database upgrade is blocked by another open connection.",
        ),
      );
    };

    request.onsuccess = () => {
      const database = request.result;

      // WHY: A blocked request may eventually succeed after
      //      its original caller has already received failure.
      if (blocked) {
        database.close();
        return;
      }

      // REQ: Do not prevent future schema migrations.
      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };
  });
}

/**
 * Execute one IndexedDB request within a transaction.
 *
 * REQ: Resolve only when the complete transaction succeeds.
 * REQ: Reject aborted transactions even if a request succeeded.
 *
 * @param {IDBDatabase} database - Open database.
 * @param {string} storeName - Object store name.
 * @param {string} mode - Transaction access mode.
 * @param {Function} operation - Synchronous request factory.
 * @returns {Promise<*>} Committed request result.
 */
export function runIndexedRequest(
  database,
  storeName,
  mode,
  operation,
) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      storeName,
      mode,
    );

    let result;
    let operationError = null;

    transaction.oncomplete = () => {
      resolve(result);
    };

    transaction.onabort = () => {
      reject(
        operationError ??
        transaction.error ??
        new Error("Database transaction aborted."),
      );
    };

    transaction.onerror = () => {
      reject(
        operationError ??
        transaction.error ??
        new Error("Database transaction failed."),
      );
    };

    try {
      const store = transaction.objectStore(storeName);

      const request = operation(store);

      request.onsuccess = () => {
        result = request.result;
      };

      request.onerror = () => {
        operationError = request.error;
      };
    } catch (error) {
      operationError = error;

      transaction.abort();
    }
  });
}

/**
 * Modify an existing IndexedDB record atomically.
 *
 * REQ: Read and write within the same transaction.
 * REQ: Reject modifications of nonexistent records.
 * REQ: Resolve only after transaction commitment.
 * REQ: Apply the transformation synchronously.
 *
 * @param {IDBDatabase} database - Open database connection.
 * @param {string} storeName - Object store name.
 * @param {*} key - Existing record identity.
 * @param {Function} transform - Record transformation.
 * @returns {Promise<Object>} Committed record.
 */
export function modifyIndexedRecord(
  database,
  storeName,
  key,
  transform,
) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      storeName,
      "readwrite",
    );

    let result;
    let operationError = null;

    transaction.oncomplete = () => {
      resolve(result);
    };

    transaction.onabort = () => {
      reject(
        operationError ??
        transaction.error ??
        new Error("Record modification aborted."),
      );
    };

    transaction.onerror = (event) => {
      operationError ??=
        event.target.error ??
        transaction.error;
    };

    try {
      const store = transaction.objectStore(storeName);

      const request = store.get(key);

      request.onsuccess = () => {
        try {
          if (request.result === undefined) {
            throw new DOMException(
              "Record no longer exists.",
              "NotFoundError",
            );
          }

          result = transform(request.result);

          store.put(result);
        } catch (error) {
          operationError = error;

          transaction.abort();
        }
      };
    } catch (error) {
      operationError = error;

      transaction.abort();
    }
  });
}