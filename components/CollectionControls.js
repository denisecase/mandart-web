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
  listCollectionCreations,
  openCollectionCreation,
  renameCollectionCreation,
  deleteCollectionCreation,
} from "../services/actions-collection.js";

import { createCollectionGallery } from "./CollectionGallery.js";

import { getFileLabel } from "../state/state-file.js";

import { subscribeToShapeState } from "../state/state-shape-inputs.js";

import { subscribeToColorState } from "../state/state-color-inputs.js";

import { normalizeCollectionName } from "../models/CollectionEntry.js";

import { eventBus } from "../utils/event-bus.js";

const controllers = new WeakMap();

/**
 * Initialize personal collection controls.
 */
export function initCollectionControls() {
  const panel = document.getElementById("collectionEditor");

  const form = document.getElementById("collectionSaveForm");

  const nameInput = document.getElementById("collectionArtworkName");

  const saveButton = document.getElementById("collectionSaveBtn");

  const status = document.getElementById("collectionSaveStatus");

  const count = document.getElementById("collectionCount");

  const galleryContainer = document.getElementById("collectionGallery");

  const galleryStatus = document.getElementById("collectionGalleryStatus");

  const renameDialog = document.getElementById("collectionRenameDialog");

  const renameForm = document.getElementById("collectionRenameForm");

  const renameInput = document.getElementById("collectionRenameInput");

  const renameCancel = document.getElementById("collectionRenameCancel");

  if (
    !panel ||
    !form ||
    !nameInput ||
    !saveButton ||
    !status ||
    !count ||
    !galleryContainer ||
    !galleryStatus ||
    !renameDialog ||
    !renameForm ||
    !renameInput ||
    !renameCancel
  ) {
    return null;
  }

  if (controllers.has(form)) {
    return controllers.get(form);
  }

  let saving = false;
  let managing = false;
  let disposed = false;

  let countRequest = 0;
  let renameEntry = null;

  const gallery = createCollectionGallery(galleryContainer, {
    onOpen: handleOpen,
    onRename: handleRename,
    onDelete: handleDelete,
  });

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
      managing ||
      !hasValidName() ||
      !canSaveCurrentArtwork();

    gallery.setBusy(disposed || saving || managing);
  }

  /**
   * Report collection activity through an accessible status.
   */
  function showStatus(message, error = false) {
    status.textContent = message;

    status.classList.toggle("collection-status-error", error);
  }

  /**
   * Refresh personal creation count and thumbnail gallery.
   *
   * REQ: Ignore superseded asynchronous requests.
   * REQ: Keep saved records independent of application state.
   */
  async function refreshCount() {
    const request = ++countRequest;

    try {
      const entries = await listCollectionCreations();

      if (disposed || request !== countRequest) {
        return;
      }

      const total = entries.length;

      count.textContent =
        total === 1 ? "1 saved creation" : `${total} saved creations`;

      gallery.render(entries);

      updateAvailability();
    } catch (error) {
      if (disposed || request !== countRequest) {
        return;
      }

      console.warn("Unable to read collection:", error);

      count.textContent = "Unable to read your collection.";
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
  // === COLLECTION MANAGEMENT ===

  function showGalleryStatus(message) {
    galleryStatus.textContent = message;
  }

  /**
   * Execute one collection management operation.
   */
  async function manageCreation(operation) {
    if (disposed || saving || managing) {
      return;
    }

    managing = true;

    updateAvailability();

    try {
      await operation();
    } catch (error) {
      console.error("Collection operation failed:", error);

      if (!disposed) {
        showGalleryStatus(
          "Unable to complete the collection operation. Please try again.",
        );
      }
    } finally {
      managing = false;

      if (!disposed) {
        updateAvailability();
      }
    }
  }

  /**
   * Restore a saved creation as current working artwork.
   */
  function handleOpen(entry) {
    void manageCreation(async () => {
      showGalleryStatus(`Opening "${entry.name}"…`);

      const opened = await openCollectionCreation(entry.id);

      if (disposed) {
        return;
      }

      nameInput.value = opened.name;

      showGalleryStatus(`Opened "${opened.name}".`);

      // WHY: Return to the primary artistic workspace
      //      after selecting a saved creation.
      document.getElementById("workspaceColor")?.click();
    });
  }

  /**
   * Open the native creation rename dialog.
   */
  function handleRename(entry) {
    if (disposed || saving || managing || renameDialog.open) {
      return;
    }

    renameEntry = entry;

    renameInput.value = entry.name;

    renameDialog.showModal();

    renameInput.focus();
    renameInput.select();
  }

  /**
   * Commit a creation name without modifying artwork.
   */
  function handleRenameSubmit(event) {
    event.preventDefault();

    if (!renameEntry) {
      return;
    }

    let name;

    try {
      name = normalizeCollectionName(renameInput.value);
    } catch (error) {
      renameInput.setCustomValidity(error.message);

      renameInput.reportValidity();

      return;
    }

    const entry = renameEntry;

    renameDialog.close();

    void manageCreation(async () => {
      const renamed = await renameCollectionCreation(entry.id, name);

      if (disposed) {
        return;
      }

      showGalleryStatus(`Renamed creation to "${renamed.name}".`);

      eventBus.emit("collection-changed", {
        id: renamed.id,
        operation: "rename",
      });

      await refreshCount();

      // WHY: Gallery refresh replaces existing card elements.
      focusCreationAction(renamed.id, "rename");
    });
  }

  function handleRenameInput() {
    renameInput.setCustomValidity("");
  }

  function handleRenameCancel() {
    renameDialog.close();
  }

  function handleRenameClosed() {
    renameEntry = null;

    renameInput.setCustomValidity("");
  }

  /**
   * Restore keyboard focus after refreshing gallery cards.
   */
  function focusCreationAction(id, action) {
    if (panel.hidden) {
      return;
    }

    const card = Array.from(
      galleryContainer.querySelectorAll("[data-collection-id]"),
    ).find((element) => element.dataset.collectionId === id);

    card
      ?.querySelector(`[data-collection-action="${action}"]`)
      ?.focus({ preventScroll: true });
  }

  /**
   * Delete an explicitly confirmed personal creation.
   */
  function handleDelete(entry) {
    void manageCreation(async () => {
      await deleteCollectionCreation(entry.id);

      if (disposed) {
        return;
      }

      showGalleryStatus(`Deleted "${entry.name}" from your collection.`);

      eventBus.emit("collection-changed", {
        id: entry.id,
        operation: "delete",
      });

      await refreshCount();
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      disposed ||
      saving ||
      managing ||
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
      const entry = await saveCurrentArtworkToCollection(nameInput.value);

      if (disposed) {
        return;
      }

      showStatus(`Saved "${entry.name}" to your collection.`);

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

      console.error("Unable to save artwork:", error);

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

  renameForm.addEventListener("submit", handleRenameSubmit);

  renameInput.addEventListener("input", handleRenameInput);

  renameCancel.addEventListener("click", handleRenameCancel);

  renameDialog.addEventListener("close", handleRenameClosed);
  nameInput.addEventListener("input", updateAvailability);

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

  const unsubscribeShape = subscribeToShapeState(updateAvailability);

  const unsubscribeColor = subscribeToColorState(updateAvailability);

  const controller = {
    refresh: refreshCount,

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      countRequest++;

      form.removeEventListener("submit", handleSubmit);

      nameInput.removeEventListener("input", updateAvailability);

      renameForm.removeEventListener("submit", handleRenameSubmit);

      renameInput.removeEventListener("input", handleRenameInput);

      renameCancel.removeEventListener("click", handleRenameCancel);

      renameDialog.removeEventListener("close", handleRenameClosed);

      if (renameDialog.open) {
        renameDialog.close();
      }

      gallery.dispose();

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
