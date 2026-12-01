// ============================================================
// tests/storage-capacity.test.js
// ============================================================
//
// WHAT: Browser storage capacity and persistence tests.
// REQ: Handle supported and unsupported storage capabilities.
// REQ: Preserve accurate advisory storage information.
// REQ: Do not request persistence automatically.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import {
  formatStorageBytes,
  getStorageInformation,
  requestPersistentStorage,
} from "../services/storage-capacity.js";

// === BYTE FORMATTING ===

test("storage formatting preserves zero bytes", () => {
  assert.equal(
    formatStorageBytes(0),
    "0 B",
  );
});

test("storage formatting uses binary units", () => {
  assert.equal(
    formatStorageBytes(1024),
    "1 KiB",
  );

  assert.equal(
    formatStorageBytes(1024 ** 2),
    "1 MiB",
  );

  assert.equal(
    formatStorageBytes(1024 ** 3),
    "1 GiB",
  );

  assert.equal(
    formatStorageBytes(1024 ** 4),
    "1 TiB",
  );
});

test("storage formatting supports fractional units", () => {
  assert.equal(
    formatStorageBytes(1536),
    "1.5 KiB",
  );
});

test("invalid storage estimates are unavailable", () => {
  for (const value of [
    null,
    undefined,
    NaN,
    Infinity,
    -1,
  ]) {
    assert.equal(
      formatStorageBytes(value),
      "Unavailable",
    );
  }
});

// === STORAGE INFORMATION ===

test("storage information handles unsupported browser", async () => {
  const info = await getStorageInformation(null);

  assert.equal(info.persistenceSupported, false);
  assert.equal(info.estimateSupported, false);

  assert.equal(info.persistent, null);
  assert.equal(info.usage, null);
  assert.equal(info.quota, null);
  assert.equal(info.available, null);
  assert.equal(info.fractionUsed, null);

  assert.equal(info.nearingQuota, false);
});

test("storage information reports granted persistence", async () => {
  const info = await getStorageInformation({
    persisted: async () => true,
    persist: async () => true,
  });

  assert.equal(info.persistenceSupported, true);
  assert.equal(info.persistent, true);
});

test("storage information reports nonpersistent storage", async () => {
  const info = await getStorageInformation({
    persisted: async () => false,
    persist: async () => false,
  });

  assert.equal(info.persistenceSupported, true);
  assert.equal(info.persistent, false);
});

test("storage information calculates advisory remaining capacity", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 250,
      quota: 1000,
    }),
  });

  assert.equal(info.estimateSupported, true);

  assert.equal(info.usage, 250);
  assert.equal(info.quota, 1000);
  assert.equal(info.available, 750);
  assert.equal(info.fractionUsed, 0.25);

  assert.equal(info.nearingQuota, false);
});

test("storage information preserves zero usage", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 0,
      quota: 1000,
    }),
  });

  assert.equal(info.usage, 0);
  assert.equal(info.available, 1000);
  assert.equal(info.fractionUsed, 0);
});

test("storage information warns at eighty percent usage", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 800,
      quota: 1000,
    }),
  });

  assert.equal(info.nearingQuota, true);
});

test("remaining capacity cannot be negative", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 1200,
      quota: 1000,
    }),
  });

  assert.equal(info.available, 0);
  assert.equal(info.fractionUsed, 1.2);
  assert.equal(info.nearingQuota, true);
});

test("zero quota does not cause division by zero", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 0,
      quota: 0,
    }),
  });

  assert.equal(info.available, 0);
  assert.equal(info.fractionUsed, null);
});

test("missing storage estimates remain unavailable", async () => {
  const info = await getStorageInformation({
    estimate: async () => ({
      usage: 200,
    }),
  });

  assert.equal(info.usage, 200);
  assert.equal(info.quota, null);
  assert.equal(info.available, null);
});

test("storage information tolerates failed estimate requests", async () => {
  const info = await getStorageInformation({
    estimate: async () => {
      throw new Error("Unavailable");
    },
  });

  assert.equal(info.usage, null);
  assert.equal(info.quota, null);
});

test("storage information tolerates failed persistence checks", async () => {
  const info = await getStorageInformation({
    persisted: async () => {
      throw new Error("Unavailable");
    },
  });

  assert.equal(info.persistent, null);
});

test("storage information never requests persistence", async () => {
  let requests = 0;

  await getStorageInformation({
    persisted: async () => false,

    persist: async () => {
      requests++;
      return true;
    },
  });

  assert.equal(requests, 0);
});

// === EXPLICIT PERSISTENCE REQUESTS ===

test("persistent storage request reports grant", async () => {
  assert.equal(
    await requestPersistentStorage({
      persist: async () => true,
    }),
    true,
  );
});

test("persistent storage request reports denial", async () => {
  assert.equal(
    await requestPersistentStorage({
      persist: async () => false,
    }),
    false,
  );
});

test("unsupported persistence requests report unavailable", async () => {
  assert.equal(
    await requestPersistentStorage(null),
    null,
  );
});

test("failed persistence requests propagate errors", async () => {
  await assert.rejects(
    () => requestPersistentStorage({
      persist: async () => {
        throw new Error("Permission unavailable");
      },
    }),
    /Permission unavailable/,
  );
});