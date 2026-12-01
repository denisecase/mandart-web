// ============================================================
// components/CollectionStorageControls.js
// ============================================================
//
// WHAT: Personal collection storage information controls.
// WHY: Help users preserve their local creative work.
//
// REQ: Retrieve storage information on demand.
// REQ: Request persistence only through explicit user action.
// REQ: Report browser decisions accurately.
// REQ: Ignore obsolete asynchronous storage responses.
// REQ: Refresh estimates after collection changes.
// REQ: Do not modify artwork or collection records.
// ============================================================

import {
  getStorageInformation,
  requestPersistentStorage,
  formatStorageBytes,
} from "../services/storage-capacity.js";

import { eventBus } from "../utils/event-bus.js";

const controllers = new WeakMap();

/**
 * Initialize collection storage information controls.
 */
export function initCollectionStorageControls() {
  const panel = document.getElementById(
    "collectionEditor",
  );

  const persistence = document.getElementById(
    "collectionPersistenceStatus",
  );

  const usage = document.getElementById(
    "collectionStorageUsage",
  );

  const quota = document.getElementById(
    "collectionStorageQuota",
  );

  const available = document.getElementById(
    "collectionStorageAvailable",
  );

  const progress = document.getElementById(
    "collectionStorageProgress",
  );

  const warning = document.getElementById(
    "collectionStorageWarning",
  );

  const persistButton = document.getElementById(
    "collectionPersistBtn",
  );

  const status = document.getElementById(
    "collectionStorageStatus",
  );

  if (
    !panel ||
    !persistence ||
    !usage ||
    !quota ||
    !available ||
    !progress ||
    !warning ||
    !persistButton ||
    !status
  ) {
    return null;
  }

  if (controllers.has(panel)) {
    return controllers.get(panel);
  }

  let disposed = false;
  let requesting = false;
  let requestId = 0;

  let information = null;

  /**
   * Synchronize persistence request availability.
   */
  function updateAvailability() {
    persistButton.hidden =
      !information?.persistenceSupported ||
      information?.persistent === true;

    persistButton.disabled =
      disposed ||
      requesting ||
      panel.hidden ||
      persistButton.hidden;
  }

  /**
   * Display available storage information.
   */
  function renderInformation(info) {
    information = info;

    if (info.persistent === true) {
      persistence.textContent =
        "Persistent storage is enabled.";
    } else if (info.persistent === false) {
      persistence.textContent =
        "Storage is currently managed by the browser.";
    } else {
      persistence.textContent =
        "Storage persistence status is unavailable.";
    }

    usage.textContent =
      formatStorageBytes(info.usage);

    quota.textContent =
      formatStorageBytes(info.quota);

    available.textContent =
      formatStorageBytes(info.available);

    progress.hidden =
      info.fractionUsed === null;

    progress.value = Math.min(
      1,
      info.fractionUsed ?? 0,
    );

    warning.hidden = !info.nearingQuota;

    updateAvailability();
  }

  /**
   * Retrieve current browser storage information.
   */
  async function refresh() {
    if (disposed || panel.hidden) {
      return;
    }

    const currentRequest = ++requestId;

    const info = await getStorageInformation();

    if (
      disposed ||
      currentRequest !== requestId
    ) {
      return;
    }

    renderInformation(info);
  }

  /**
   * Request persistent storage through user activation.
   */
  async function handlePersistenceRequest() {
    if (
      disposed ||
      requesting ||
      persistButton.disabled
    ) {
      return;
    }

    requesting = true;

    updateAvailability();

    status.textContent =
      "Requesting persistent storage…";

    try {
      const granted =
        await requestPersistentStorage();

      if (disposed) {
        return;
      }

      if (granted === true) {
        status.textContent =
          "Persistent storage granted by the browser.";
      } else if (granted === false) {
        status.textContent =
          "Persistent storage was not granted. " +
          "Continue keeping collection backups.";
      } else {
        status.textContent =
          "Persistent storage requests are unavailable.";
      }
    } catch (error) {
      console.warn(
        "Storage persistence request failed:",
        error,
      );

      if (!disposed) {
        status.textContent =
          "Unable to request persistent storage. " +
          "Your collection remains available.";
      }
    } finally {
      requesting = false;

      if (!disposed) {
        updateAvailability();

        await refresh();
      }
    }
  }

  /**
   * Retrieve storage information when Collection is visible.
   */
  function handleWorkspaceChanged() {
    updateAvailability();

    if (!panel.hidden) {
      void refresh();
    }
  }

  persistButton.addEventListener(
    "click",
    handlePersistenceRequest,
  );

  const unsubscribeWorkspace = eventBus.subscribe(
    "workspace-changed",
    handleWorkspaceChanged,
  );

  const unsubscribeCollection = eventBus.subscribe(
    "collection-changed",
    refresh,
  );

  const controller = {
    refresh,

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;
      requestId++;

      persistButton.removeEventListener(
        "click",
        handlePersistenceRequest,
      );

      unsubscribeWorkspace();
      unsubscribeCollection();

      persistButton.disabled = true;

      controllers.delete(panel);
    },
  };

  controllers.set(panel, controller);

  handleWorkspaceChanged();

  return controller;
}