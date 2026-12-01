// ============================================================
// components/CollectionControls.js
// ============================================================
//
// WHAT: Personal collection workspace interaction controls.
// WHY: Make saving personal artwork simple and reliable.
//
// REQ: Initialize controls only once.
// REQ: Open storage only when needed.
// REQ: Prevent concurrent save submissions.
// REQ: Report success only after persistent storage succeeds.
// REQ: Preserve entered names when saving fails.
// REQ: Preserve current mathematical and artistic state.
// REQ: Use accessible native form controls.
// ============================================================

import {
  canSaveCurrentArtwork,
  saveCurrentArtworkToCollection,
  countCollectionCreations,
} from "../services/actions-collection.js";

import {
  getFileLabel,
} from "../state/state-file.js";

import {
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

import {
  subscribeToColorState,
} from "../state/state-color-inputs.js";

import {
  normalizeCollectionName,
} from "../models/CollectionEntry.js";

import { eventBus } from "../utils/event-bus.js";

const controllers = new WeakMap();

/**
 * Initialize personal collection controls.
 */
export function initCollectionControls() {
  const panel = document.getElementById(
    "collectionEditor",
  );

  const form = document.getElementById(
    "collectionSaveForm",
  );

  const nameInput = document.getElementById(
    "collectionArtworkName",
  );

  const saveButton = document.getElementById(
    "collectionSaveBtn",
  );

  const status = document.getElementById(
    "collectionSaveStatus",
  );

  const count = document.getElementById(
    "collectionCount",
  );

  if (
    !panel ||
    !form ||
    !nameInput ||
    !saveButton ||
    !status ||
    !count
  ) {
    return null;
  }

  if (controllers.has(form)) {
    return controllers.get(form);
  }

  let saving = false;
  let disposed = false;

  let countRequest = 0;

  /**
   * Determine whether the entered creation name is valid.
   */
  function hasValidName() {
    try {
      normalizeCollectionName(nameInput.value);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synchronize save availability with current state.
   */
  function updateAvailability() {
    saveButton.disabled =
      disposed ||
      panel.hidden ||
      saving ||
      !hasValidName() ||
      !canSaveCurrentArtwork();
  }

  /**
   * Report collection activity through an accessible status.
   */
  function showStatus(message, error = false) {
    status.textContent = message;

    status.classList.toggle(
      "collection-status-error",
      error,
    );
  }

  /**
   * Refresh the number of saved creations.
   *
   * REQ: Ignore superseded asynchronous count requests.
   */
  async function refreshCount() {
    const request = ++countRequest;

    try {
      const total = await countCollectionCreations();

      if (disposed || request !== countRequest) {
        return;
      }

      count.textContent =
        total === 1
          ? "1 saved creation"
          : `${total} saved creations`;
    } catch (error) {
      if (disposed || request !== countRequest) {
        return;
      }

      console.warn(
        "Unable to read collection:",
        error,
      );

      count.textContent =
        "Unable to read your collection.";
    }
  }

  /**
   * Initialize the visible collection workspace.
   */
  function activateCollection() {
    if (!nameInput.value.trim()) {
      nameInput.value = getFileLabel().slice(0, 120);
    }

    updateAvailability();

    void refreshCount();
  }

  /**
   * Respond to creative workspace changes.
   */
  function handleWorkspaceChanged() {
    if (panel.hidden) {
      updateAvailability();
      return;
    }

    activateCollection();
  }

  /**
   * Save an independent creation.
   */
  async function handleSubmit(event) {
    event.preventDefault();

    if (
      disposed ||
      saving ||
      panel.hidden ||
      !hasValidName() ||
      !canSaveCurrentArtwork()
    ) {
      return;
    }

    saving = true;

    nameInput.disabled = true;

    updateAvailability();

    showStatus("Saving artwork…");

    try {
      const entry =
        await saveCurrentArtworkToCollection(
          nameInput.value,
        );

      if (disposed) {
        return;
      }

      showStatus(
        `Saved "${entry.name}" to your collection.`,
      );

      // REQ: Notify only after successful persistence.
      eventBus.emit("collection-changed", {
        id: entry.id,
        operation: "add",
      });

      await refreshCount();
    } catch (error) {
      if (disposed) {
        return;
      }

      console.error(
        "Unable to save artwork:",
        error,
      );

      showStatus(
        error.name === "QuotaExceededError"
          ? "Not enough browser storage. Save MandArt to keep a copy."
          : "Unable to save artwork. Please try again or use Save MandArt.",
        true,
      );
    } finally {
      saving = false;

      if (!disposed) {
        nameInput.disabled = false;

        updateAvailability();
      }
    }
  }

  form.addEventListener("submit", handleSubmit);

  nameInput.addEventListener(
    "input",
    updateAvailability,
  );

  const unsubscribeWorkspace = eventBus.subscribe(
    "workspace-changed",
    handleWorkspaceChanged,
  );

  const unsubscribeRendered = eventBus.subscribe(
    "artwork-rendered",
    updateAvailability,
  );

  const unsubscribeSettled = eventBus.subscribe(
    "artwork-render-settled",
    updateAvailability,
  );

  const unsubscribeShape =
    subscribeToShapeState(updateAvailability);

  const unsubscribeColor =
    subscribeToColorState(updateAvailability);

  const controller = {
    refresh: refreshCount,

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      countRequest++;

      form.removeEventListener(
        "submit",
        handleSubmit,
      );

      nameInput.removeEventListener(
        "input",
        updateAvailability,
      );

      unsubscribeWorkspace();
      unsubscribeRendered();
      unsubscribeSettled();
      unsubscribeShape();
      unsubscribeColor();

      saveButton.disabled = true;
      nameInput.disabled = false;

      controllers.delete(form);
    },
  };

  controllers.set(form, controller);

  if (!panel.hidden) {
    activateCollection();
  } else {
    updateAvailability();
  }

  return controller;
}