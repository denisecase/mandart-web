// ============================================================
// e2e/storage-collection.spec.js
// ============================================================
//
// WHAT: Verify real browser-local collection persistence.
// WHY: Exercise native IndexedDB behavior without mocks.
//
// REQ: Preserve creations across page reloads.
// REQ: Reject duplicate collection identities.
// REQ: Preserve binary thumbnail data.
// REQ: Isolate test databases from personal artwork.
// ============================================================

import { test, expect } from "@playwright/test";

import { createPictureDefinition } from "../tests/fixtures/picture-definition.js";

function makeRecord(overrides = {}) {
  return {
    id: "creation-one",
    name: "Northern Lights",
    picture: createPictureDefinition(),

    ...overrides,
  };
}

async function initializeStorageTest(page) {
  await page.goto("/");

  return `mandart-storage-test-${crypto.randomUUID()}`;
}

async function deleteTestDatabase(page, name) {
  await page.evaluate(
    (name) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);

        request.onsuccess = () => resolve();

        request.onerror = () => reject(request.error);

        request.onblocked = () =>
          reject(new Error("Test database deletion blocked."));
      }),
    name,
  );
}

// === BASIC PERSISTENCE ===

test("collection stores and retrieves a creation", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const saved = await collection.add(record);

          const restored = await collection.get(saved.id);

          return {
            saved,
            restored,

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.count).toBe(1);
    expect(result.restored).toEqual(result.saved);

    expect(result.restored.name).toBe("Northern Lights");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("collection survives closing and reopening database", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const first = await openCollection({ name });

        try {
          await first.add(record);
        } finally {
          first.close();
        }

        const second = await openCollection({ name });

        try {
          return await second.get(record.id);
        } finally {
          second.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.picture).toEqual(createPictureDefinition());
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("collection survives application page reload", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add(record);
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    await page.reload();

    const restored = await page.evaluate(async (name) => {
      const { openCollection } =
        await import("/services/storage-collection.js");

      const collection = await openCollection({ name });

      try {
        return await collection.get("creation-one");
      } finally {
        collection.close();
      }
    }, name);

    expect(restored.name).toBe("Northern Lights");

    expect(restored.picture).toEqual(createPictureDefinition());
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === IDENTITY AND TRANSACTION SAFETY ===

test("duplicate identity cannot overwrite existing creation", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add(record);

          let errorName = null;

          try {
            await collection.add({
              ...record,
              name: "Unwanted replacement",
            });
          } catch (error) {
            errorName = error.name;
          }

          return {
            errorName,
            count: await collection.count(),
            restored: await collection.get(record.id),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.errorName).toBe("ConstraintError");
    expect(result.count).toBe(1);

    expect(result.restored.name).toBe("Northern Lights");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("creations may share names without sharing identities", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const entries = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add(record);

          await collection.add({
            ...record,
            id: "creation-two",
          });

          return await collection.list();
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(entries).toHaveLength(2);

    expect(entries[0].name).toBe(entries[1].name);

    expect(entries[0].id).not.toBe(entries[1].id);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("collection lists most recently modified creation first", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const entries = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add({
            ...record,

            createdAt: "2026-12-01T10:00:00.000Z",
            updatedAt: "2026-12-01T10:00:00.000Z",
          });

          await collection.add({
            ...record,

            id: "creation-two",

            createdAt: "2026-12-01T11:00:00.000Z",
            updatedAt: "2026-12-01T11:00:00.000Z",
          });

          return await collection.list();
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(entries.map((entry) => entry.id)).toEqual([
      "creation-two",
      "creation-one",
    ]);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === MODIFICATION AND DELETION ===

test("collection replacement preserves stable identity", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const saved = await collection.add(record);

          await collection.put({
            ...saved,
            name: "Renamed creation",
          });

          return {
            count: await collection.count(),
            restored: await collection.get(saved.id),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.count).toBe(1);

    expect(result.restored.id).toBe("creation-one");

    expect(result.restored.name).toBe("Renamed creation");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("deleting one creation preserves other creations", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add(record);

          await collection.add({
            ...record,
            id: "creation-two",
          });

          await collection.remove(record.id);

          return {
            removed: await collection.get(record.id),
            remaining: await collection.list(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.removed).toBeNull();

    expect(result.remaining).toHaveLength(1);

    expect(result.remaining[0].id).toBe("creation-two");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === BINARY STORAGE ===

test("collection preserves binary thumbnail and lock metadata", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const thumbnail = new Blob([new Uint8Array([10, 20, 30, 40])], {
            type: "image/png",
          });

          await collection.add({
            ...record,

            thumbnail,

            paletteLocks: [true, false, true],
          });

          const restored = await collection.get(record.id);

          return {
            isBlob: restored.thumbnail instanceof Blob,

            type: restored.thumbnail.type,

            bytes: Array.from(
              new Uint8Array(await restored.thumbnail.arrayBuffer()),
            ),

            locks: restored.paletteLocks,
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.isBlob).toBe(true);
    expect(result.type).toBe("image/png");
    expect(result.bytes).toEqual([10, 20, 30, 40]);
    expect(result.locks).toEqual([true, false, true]);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("closed collection connection rejects subsequent requests", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const error = await page.evaluate(async (name) => {
      const { openCollection } =
        await import("/services/storage-collection.js");

      const collection = await openCollection({ name });

      collection.close();
      collection.close();

      try {
        await collection.list();
        return null;
      } catch (error) {
        return error.message;
      }
    }, name);

    expect(error).toBe("Collection connection is closed.");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === ATOMIC RECORD RENAMING ===

test("renaming preserves all other collection record data", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const before = await collection.add(record);

          const after = await collection.rename(before.id, "  New name  ");

          return {
            before,
            after,
            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.count).toBe(1);

    expect(result.after).toEqual({
      ...result.before,

      name: "New name",
      updatedAt: result.after.updatedAt,
    });

    expect(Date.parse(result.after.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(result.before.updatedAt),
    );
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("renaming deleted creation does not recreate it", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          await collection.add(record);

          await collection.remove(record.id);

          let errorName = null;

          try {
            await collection.rename(record.id, "New name");
          } catch (error) {
            errorName = error.name;
          }

          return {
            errorName,
            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.errorName).toBe("NotFoundError");
    expect(result.count).toBe(0);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === EXPLICIT ARTWORK UPDATES ===

test("updating creation preserves identity and provenance", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const before = await collection.add(record);

          const after = await collection.update(
            before.id,
            {
              name: "Updated creation",

              picture: {
                ...before.picture,

                id: "replacement-picture-id",
                scale: 180,
              },

              paletteLocks: [true, false, true],

              thumbnail: null,
            },
            before.updatedAt,
          );

          return {
            before,
            after,

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      {
        name,

        record: makeRecord({
          source: "catalog",
          sourceName: "Original discovery",
        }),
      },
    );

    expect(result.count).toBe(1);

    expect(result.after.id).toBe(result.before.id);

    expect(result.after.picture.id).toBe(result.before.picture.id);

    expect(result.after.createdAt).toBe(result.before.createdAt);

    expect(result.after.source).toBe(result.before.source);

    expect(result.after.sourceName).toBe(result.before.sourceName);

    expect(result.after.picture.scale).toBe(180);

    expect(result.after.paletteLocks).toEqual([true, false, true]);

    expect(Date.parse(result.after.updatedAt)).toBeGreaterThan(
      Date.parse(result.before.updatedAt),
    );
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("updating deleted creation does not recreate it", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const saved = await collection.add(record);

          await collection.remove(saved.id);

          let errorName = null;

          try {
            await collection.update(saved.id, saved, saved.updatedAt);
          } catch (error) {
            errorName = error.name;
          }

          return {
            errorName,
            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.errorName).toBe("NotFoundError");

    expect(result.count).toBe(0);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("stale collection update cannot overwrite newer revision", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const first = await openCollection({ name });
        const second = await openCollection({ name });

        try {
          const original = await first.add(record);

          await second.rename(original.id, "Newer revision");

          let errorName = null;

          try {
            await first.update(
              original.id,
              {
                ...original,

                name: "Stale replacement",
              },
              original.updatedAt,
            );
          } catch (error) {
            errorName = error.name;
          }

          return {
            errorName,

            restored: await first.get(original.id),
          };
        } finally {
          first.close();
          second.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.errorName).toBe("InvalidStateError");

    expect(result.restored.name).toBe("Newer revision");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

// === NON-DESTRUCTIVE COLLECTION IMPORT ===

test("collection merge preserves existing identities", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const original = await collection.add(record);

          const counts = await collection.merge([
            {
              ...original,

              name: "Unwanted replacement",
            },
            {
              ...original,

              id: "creation-two",
              name: "Imported creation",
            },
          ]);

          return {
            counts,

            original: await collection.get(original.id),

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.counts).toEqual({
      imported: 1,
      skipped: 1,
    });

    expect(result.count).toBe(2);

    expect(result.original.name).toBe("Northern Lights");
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("repeated collection imports are idempotent", async ({ page }) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          const first = await collection.merge([record]);

          const second = await collection.merge([record]);

          return {
            first,
            second,

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.first).toEqual({
      imported: 1,
      skipped: 0,
    });

    expect(result.second).toEqual({
      imported: 0,
      skipped: 1,
    });

    expect(result.count).toBe(1);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("collection merge rejects invalid records before writing", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          let rejected = false;

          try {
            await collection.merge([
              record,
              {
                ...record,

                id: "invalid-creation",

                picture: {
                  ...record.picture,

                  scale: 0,
                },
              },
            ]);
          } catch {
            rejected = true;
          }

          return {
            rejected,

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.rejected).toBe(true);
    expect(result.count).toBe(0);
  } finally {
    await deleteTestDatabase(page, name);
  }
});

test("collection merge rejects duplicate identities before writing", async ({
  page,
}) => {
  const name = await initializeStorageTest(page);

  try {
    const result = await page.evaluate(
      async ({ name, record }) => {
        const { openCollection } =
          await import("/services/storage-collection.js");

        const collection = await openCollection({ name });

        try {
          let rejected = false;

          try {
            await collection.merge([record, record]);
          } catch {
            rejected = true;
          }

          return {
            rejected,

            count: await collection.count(),
          };
        } finally {
          collection.close();
        }
      },
      { name, record: makeRecord() },
    );

    expect(result.rejected).toBe(true);
    expect(result.count).toBe(0);
  } finally {
    await deleteTestDatabase(page, name);
  }
});
