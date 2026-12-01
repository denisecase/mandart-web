// ============================================================
// services/storage-capacity.js
// ============================================================
//
// WHAT: Browser storage capacity and persistence services.
// WHY: Support informed local-first storage management.
//
// REQ: Report storage estimates without claiming exact capacity.
// REQ: Support explicit persistent storage requests.
// REQ: Handle unavailable browser storage capabilities.
// REQ: Distinguish unavailable estimates from zero usage.
// REQ: Do not request persistence automatically.
// REQ: Do not modify or delete stored application data.
// REQ: Do not depend on application-specific state.
//
// OBS: Storage estimates apply to the entire website origin.
// OBS: Persistent storage does not replace external backups.
// ============================================================

const STORAGE_WARNING_FRACTION = 0.8;

/**
 * Normalize an estimated storage byte count.
 */
function normalizeBytes(value) {
  return Number.isFinite(value) && value >= 0
    ? value
    : null;
}

/**
 * Format a byte count using binary storage units.
 */
export function formatStorageBytes(bytes) {
  if (
    !Number.isFinite(bytes) ||
    bytes < 0
  ) {
    return "Unavailable";
  }

  const units = [
    "B",
    "KiB",
    "MiB",
    "GiB",
    "TiB",
  ];

  let value = bytes;
  let index = 0;

  while (
    value >= 1024 &&
    index < units.length - 1
  ) {
    value /= 1024;
    index++;
  }

  return `${Number(value.toFixed(1))} ${units[index]}`;
}

/**
 * Retrieve browser storage capabilities and estimates.
 *
 * @param {StorageManager} storage - Optional storage manager.
 * @returns {Promise<Object>} Browser storage information.
 */
export async function getStorageInformation(
  storage = globalThis.navigator?.storage,
) {
  const persistenceSupported =
    typeof storage?.persist === "function" &&
    typeof storage?.persisted === "function";

  const estimateSupported =
    typeof storage?.estimate === "function";

  let persistent = null;
  let usage = null;
  let quota = null;

  if (
    typeof storage?.persisted === "function"
  ) {
    try {
      const result = await storage.persisted();

      persistent =
        typeof result === "boolean"
          ? result
          : null;
    } catch {
      // OBS: Persistence information may be unavailable
      //      because of browser policy or privacy settings.
    }
  }

  if (estimateSupported) {
    try {
      const estimate = await storage.estimate();

      usage = normalizeBytes(estimate?.usage);
      quota = normalizeBytes(estimate?.quota);
    } catch {
      // OBS: Storage estimates are advisory information.
      //      Unavailable estimates must not prevent saving.
    }
  }

  const available =
    usage !== null && quota !== null
      ? Math.max(0, quota - usage)
      : null;

  const fractionUsed =
    usage !== null &&
    quota !== null &&
    quota > 0
      ? usage / quota
      : null;

  return {
    persistenceSupported,
    estimateSupported,

    persistent,

    usage,
    quota,
    available,
    fractionUsed,

    nearingQuota:
      fractionUsed !== null &&
      fractionUsed >= STORAGE_WARNING_FRACTION,
  };
}

/**
 * Request protection against routine storage eviction.
 *
 * REQ: Invoke from an explicit user action.
 * REQ: Report the browser's actual decision.
 *
 * @returns {Promise<boolean|null>} Granted, denied,
 *                                  or unavailable.
 */
export async function requestPersistentStorage(
  storage = globalThis.navigator?.storage,
) {
  if (typeof storage?.persist !== "function") {
    return null;
  }

  const granted = await storage.persist();

  return granted === true;
}