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
  getActiveCollectionCreation,
  updateCurrentCollectionCreation,
} from "../services/actions-collection.js";

import {
  exportCollectionCreation,
  exportCollectionCreationBackup,
  exportCollectionBackup,
  importCollectionBackup,
} from "../services/actions-collection-transfer.js";

import { createCollectionGallery } from "./CollectionGallery.js";

import { getFileLabel, subscribeToFileState } from "../state/state-file.js";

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

  const updateButton = document.getElementById("collectionUpdateBtn");

  const saveLabel = document.getElementById("collectionSaveLabel");

  const activeStatus = document.getElementById("collectionActiveStatus");

  const status = document.getElementById("collectionSaveStatus");

  const count = document.getElementById("collectionCount");

  const galleryContainer = document.getElementById("collectionGallery");

  const galleryStatus = document.getElementById("collectionGalleryStatus");

  const exportButton = document.getElementById("collectionExportBtn");

  const importButton = document.getElementById("collectionImportBtn");

  const importFile = document.getElementById("collectionImportFile");

  const transferStatus = document.getElementById("collectionTransferStatus");

  const renameDialog = document.getElementById("collectionRenameDialog");

  const renameForm = document.getElementById("collectionRenameForm");

  const renameInput = document.getElementById("collectionRenameInput");

  const renameCancel = document.getElementById("collectionRenameCancel");

  if (
    !panel ||
    !form ||
    !nameInput ||
    !saveButton ||
    !updateButton ||
    !saveLabel ||
    !activeStatus ||
    !status ||
    !count ||
    !galleryContainer ||
    !galleryStatus ||
    !exportButton ||
    !importButton ||
    !importFile ||
    !transferStatus ||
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

  // WHY: Determine whether the active update target
  //      still exists and matches its opened revision.
  const collectionRecords = new Map();

  const gallery = createCollectionGallery(galleryContainer, {
    onOpen: handleOpen,
    onRename: handleRename,
    onExport: handleExportCreation,
    onExportBackup: handleExportCreationBackup,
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
   * Synchronize save and update availability.
   *
   * REQ: Enable updating only for an existing creation
   *      whose persisted revision matches the open revision.
   * REQ: Always distinguish new saves from replacements.
   */
  function updateAvailability() {
    const active = getActiveCollectionCreation();

    const stored = active ? collectionRecords.get(active.id) : null;

    const busy = disposed || panel.hidden || saving || managing;

    const ready = !busy && hasValidName() && canSaveCurrentArtwork();

    const revisionMatches =
      active !== null &&
      stored != null &&
      active.updatedAt === stored.updatedAt;

    saveButton.disabled = !ready;

    updateButton.hidden = active === null;

    updateButton.disabled = !ready || !revisionMatches;

    saveLabel.textContent = active ? "Save as New" : "Add to Collection";

    activeStatus.hidden = active === null;

    if (!active) {
      activeStatus.textContent = "";
    } else if (!stored) {
      activeStatus.textContent =
        "The saved creation is unavailable. You can save a new copy.";
    } else if (!revisionMatches) {
      activeStatus.textContent = `“${stored.name}” has changed. Reopen it before updating, or save a new copy.`;
    } else {
      activeStatus.textContent = `Editing: ${stored.name}`;
    }

    // OBS: Backup and restore do not depend on the
    //      currently displayed artwork being rendered.
    exportButton.disabled = busy || collectionRecords.size === 0;

    importButton.disabled = busy;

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

      collectionRecords.clear();

      for (const entry of entries) {
        collectionRecords.set(entry.id, entry);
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

      collectionRecords.clear();

      updateAvailability();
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

      const active = getActiveCollectionCreation();

      if (active?.id === renamed.id && nameInput.value === entry.name) {
        nameInput.value = renamed.name;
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

  // === COLLECTION BACKUP AND TRANSFER ===

  /**
   * Report portable transfer activity.
   */
  function showTransferStatus(message) {
    transferStatus.textContent = message;
  }

  /**
   * Execute one collection transfer operation.
   *
   * REQ: Prevent conflicting collection operations.
   * REQ: Report failures without changing working artwork.
   */
  function manageTransfer(operation) {
    void manageCreation(async () => {
      try {
        await operation();
      } catch (error) {
        console.warn("Collection transfer failed:", error);

        if (disposed) {
          return;
        }

        showTransferStatus(
          error.name === "QuotaExceededError"
            ? "Not enough browser storage. No backup records were imported."
            : `Transfer failed: ${error.message}`,
        );
      }
    });
  }

  /**
   * Export one saved portable MandArt picture.
   */
  function handleExportCreation(entry) {
    manageTransfer(async () => {
      const filename = await exportCollectionCreation(entry.id);

      if (!disposed) {
        showTransferStatus(`Download requested: ${filename}`);
      }
    });
  }

  /**
   * Export one complete saved creation.
   */
  function handleExportCreationBackup(entry) {
    manageTransfer(async () => {
      const filename = await exportCollectionCreationBackup(entry.id);

      if (!disposed) {
        showTransferStatus(`Download requested: ${filename}`);
      }
    });
  }

  /**
   * Export the complete saved collection.
   */
  function handleExportCollection() {
    manageTransfer(async () => {
      showTransferStatus("Preparing collection backup…");

      const result = await exportCollectionBackup();

      if (!disposed) {
        showTransferStatus(
          `Download requested for ${result.count} saved creations.`,
        );
      }
    });
  }

  /**
   * Open the native backup file picker.
   */
  function handleSelectImportFile() {
    if (disposed || panel.hidden || saving || managing) {
      return;
    }

    // WHY: Selecting the same file twice must still
    //      generate a change event.
    importFile.value = "";

    importFile.click();
  }

  /**
   * Validate and merge a selected collection backup.
   */
  function handleImportFile() {
    const file = importFile.files?.[0];

    importFile.value = "";

    if (!file) {
      return;
    }

    manageTransfer(async () => {
      showTransferStatus("Validating and importing collection…");

      const result = await importCollectionBackup(file);

      if (disposed) {
        return;
      }

      showTransferStatus(
        `Imported: ${result.imported}. ` +
          `Already present: ${result.skipped}.`,
      );

      if (result.imported > 0) {
        eventBus.emit("collection-changed", {
          operation: "import",
          count: result.imported,
        });
      }

      await refreshCount();
    });
  }

  // === PERSIST CURRENT ARTWORK ===

  /**
   * Persist current artwork through an explicit save mode.
   *
   * REQ: Prevent concurrent collection operations.
   * REQ: Preserve entered names when persistence fails.
   * REQ: Never substitute a new save for a failed update.
   */
  async function persistCreation(mode) {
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

    const updating = mode === "update";

    if (updating && updateButton.disabled) {
      return;
    }

    saving = true;

    nameInput.disabled = true;

    updateAvailability();

    showStatus(updating ? "Updating artwork…" : "Saving artwork…");

    try {
      const entry = updating
        ? await updateCurrentCollectionCreation(nameInput.value)
        : await saveCurrentArtworkToCollection(nameInput.value);

      if (disposed) {
        return;
      }

      showStatus(
        updating
          ? `Updated "${entry.name}" in your collection.`
          : `Saved "${entry.name}" to your collection.`,
      );

      eventBus.emit("collection-changed", {
        id: entry.id,

        operation: updating ? "update" : "add",
      });

      await refreshCount();
    } catch (error) {
      if (disposed) {
        return;
      }

      console.error("Unable to persist artwork:", error);

      if (error.name === "QuotaExceededError") {
        showStatus(
          "Not enough browser storage. Save MandArt to keep a copy.",
          true,
        );
      } else if (
        error.name === "InvalidStateError" ||
        error.name === "NotFoundError"
      ) {
        showStatus(
          "The saved creation has changed or no longer exists. Reopen it or save a new copy.",
          true,
        );

        await refreshCount();
      } else {
        showStatus(
          "Unable to save artwork. Please try again or use Save MandArt.",
          true,
        );
      }
    } finally {
      saving = false;

      if (!disposed) {
        nameInput.disabled = false;

        updateAvailability();
      }
    }
  }

  /**
   * Save an independent creation through form submission.
   */
  function handleSubmit(event) {
    event.preventDefault();

    void persistCreation("new");
  }

  /**
   * Explicitly update the currently associated creation.
   */
  function handleUpdate() {
    void persistCreation("update");
  }

  form.addEventListener("submit", handleSubmit);

  exportButton.addEventListener("click", handleExportCollection);

  importButton.addEventListener("click", handleSelectImportFile);

  importFile.addEventListener("change", handleImportFile);

  updateButton.addEventListener("click", handleUpdate);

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

  const unsubscribeFile = subscribeToFileState(updateAvailability);

  const controller = {
    refresh: refreshCount,

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      countRequest++;

      form.removeEventListener("submit", handleSubmit);

      updateButton.removeEventListener("click", handleUpdate);

      exportButton.removeEventListener("click", handleExportCollection);

      importButton.removeEventListener("click", handleSelectImportFile);

      importFile.removeEventListener("change", handleImportFile);

      exportButton.disabled = true;
      importButton.disabled = true;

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
      unsubscribeFile();

      collectionRecords.clear();

      updateButton.disabled = true;
      updateButton.hidden = true;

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
