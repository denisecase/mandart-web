// ============================================================
// components/CollectionGallery.js
// ============================================================
//
// WHAT: Personal artwork gallery presentation.
// WHY: Browse and manage independently saved creations.
//
// REQ: Preserve stable collection record identities.
// REQ: Display saved thumbnails without recalculation.
// REQ: Use safe text-based DOM construction.
// REQ: Provide accessible native interaction controls.
// REQ: Release thumbnail object URLs when no longer needed.
// REQ: Do not modify application state directly.
// REQ: Confirm destructive deletion operations.
// ============================================================

/**
 * Create a native collection action button.
 */
function createActionButton(action, label, icon) {
  const button = document.createElement("button");

  button.type = "button";
  button.dataset.collectionAction = action;

  const symbol = document.createElement("i");

  symbol.className = `fas ${icon}`;
  symbol.setAttribute("aria-hidden", "true");

  button.appendChild(symbol);

  button.appendChild(document.createTextNode(` ${label}`));

  return button;
}

/**
 * Initialize a personal artwork gallery.
 */
export function createCollectionGallery(
  container,
  { onOpen, onRename, onExport, onExportBackup, onDelete },
) {
  const entries = new Map();
  const thumbnailUrls = new Set();

  let busy = false;

  /**
   * Release previously generated thumbnail URLs.
   */
  function releaseThumbnails() {
    for (const url of thumbnailUrls) {
      URL.revokeObjectURL(url);
    }

    thumbnailUrls.clear();
  }

  /**
   * Create a compact artwork thumbnail.
   */
  function createThumbnail(entry) {
    const wrapper = document.createElement("div");

    wrapper.className = "collection-thumbnail";

    function showPlaceholder() {
      wrapper.replaceChildren();

      const placeholder = document.createElement("span");

      placeholder.textContent = "No preview";

      wrapper.appendChild(placeholder);
    }

    if (!entry.thumbnail) {
      showPlaceholder();

      return wrapper;
    }

    const url = URL.createObjectURL(entry.thumbnail);

    thumbnailUrls.add(url);

    const image = document.createElement("img");

    image.src = url;

    // WHY: The adjacent artwork name identifies the entry.
    image.alt = "";

    image.loading = "lazy";
    image.decoding = "async";

    image.addEventListener("error", showPlaceholder, { once: true });

    wrapper.appendChild(image);

    return wrapper;
  }

  /**
   * Create a single saved artwork presentation.
   */
  function createCard(entry) {
    const card = document.createElement("article");

    card.className = "collection-card";
    card.dataset.collectionId = entry.id;
    card.setAttribute("role", "listitem");

    const thumbnail = createThumbnail(entry);

    const content = document.createElement("div");

    content.className = "collection-card-content";

    const name = document.createElement("h3");

    name.className = "collection-card-name";
    name.textContent = entry.name;

    const date = document.createElement("time");

    date.className = "collection-card-date";
    date.dateTime = entry.updatedAt;

    date.textContent = new Date(entry.updatedAt).toLocaleDateString();

    const actions = document.createElement("div");

    actions.className = "collection-card-actions";

    const open = createActionButton("open", "Open", "fa-folder-open");

    const rename = createActionButton("rename", "Rename", "fa-pencil-alt");

    const exportPicture = createActionButton("export", "Export", "fa-download");

    exportPicture.title = "Export portable MandArt picture";

    const exportBackup = createActionButton(
      "export-backup",
      "Backup",
      "fa-file-export",
    );

    exportBackup.title = "Export artwork with collection metadata";

    const remove = createActionButton("delete", "Delete", "fa-trash");

    for (const button of [open, rename, exportPicture, exportBackup, remove]) {
      button.setAttribute(
        "aria-label",
        `${button.textContent.trim()} ${entry.name}`,
      );

      button.disabled = busy;
    }

    actions.append(open, rename, exportPicture, exportBackup, remove);

    content.append(name, date, actions);

    card.append(thumbnail, content);

    return card;
  }

  /**
   * Replace the gallery with current persisted records.
   */
  function render(records) {
    const fragment = document.createDocumentFragment();

    entries.clear();

    for (const entry of records) {
      entries.set(entry.id, entry);
    }

    container.replaceChildren();

    releaseThumbnails();

    for (const entry of records) {
      fragment.appendChild(createCard(entry));
    }

    container.appendChild(fragment);
  }

  /**
   * Prevent conflicting collection actions.
   */
  function setBusy(value) {
    busy = Boolean(value);

    container.setAttribute("aria-busy", String(busy));

    for (const button of container.querySelectorAll(
      "button[data-collection-action]",
    )) {
      button.disabled = busy;
    }
  }

  /**
   * Dispatch management operations by stable identity.
   */
  function handleClick(event) {
    if (busy) {
      return;
    }

    const button = event.target.closest("[data-collection-action]");

    if (!button || !container.contains(button)) {
      return;
    }

    const card = button.closest("[data-collection-id]");

    const entry = entries.get(card?.dataset.collectionId);

    if (!entry) {
      return;
    }

    switch (button.dataset.collectionAction) {
      case "open":
        onOpen(entry);
        break;

      case "rename":
        onRename(entry);
        break;

      case "export":
        onExport(entry);
        break;

      case "export-backup":
        onExportBackup(entry);
        break;

      case "delete":
        if (
          confirm(
            `Delete "${entry.name}" from your collection? ` +
              "This cannot be undone.",
          )
        ) {
          onDelete(entry);
        }
        break;
    }
  }

  container.addEventListener("click", handleClick);

  return {
    render,
    setBusy,

    dispose() {
      container.removeEventListener("click", handleClick);

      container.replaceChildren();

      entries.clear();

      releaseThumbnails();
    },
  };
}
