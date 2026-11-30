// render/render-catalog.js
// Handles catalog UI updates (dropdown & modal).
import {
  getCatalogState,
  getCatalogLoadState,
} from "../state/state-catalog.js";
import { getUIElement } from "../globals.js";
import { getFileState } from "../state/state-file.js";
import { getCatalogFilters } from "../state/state-catalog-filters.js";
import {
  filterCatalog,
  getCatalogLabels,
  findCatalogSelection,
} from "../utils/catalog-filters.js";
import { renderCatalogOptions } from "./render-catalog-dropdown.js";

/** Initialize Catalog Rendering: render available metadata without starting a request. */
export function initRenderCatalog() {
  renderCatalogUI();
}

function showStatus(message, disabled) {
  const status = document.getElementById("galleryCatalogStatus");
  if (status) status.textContent = message;
  const surprise = document.getElementById("gallerySurpriseBtn");
  if (surprise) surprise.disabled = disabled;
}

/** Render the catalog UI: preserve the existing dropdown and thumbnail grid. */
export function renderCatalogUI() {
  const catalog = getCatalogState();
  const fileState = getFileState();
  const fileSelect = getUIElement("fileSelect");
  const catalogContainer = getUIElement("mandartList");
  if (fileSelect) renderCatalogOptions(fileSelect, catalog, fileState);
  if (!catalogContainer) return;

  renderCatalogGrid();
}

/**
 * Render discoveries matching the current Gallery filters.
 *
 * WHY: Changing Gallery filters must not rebuild the artwork
 *      selection dropdown or change the selected artwork.
 */
export function renderCatalogGrid() {
  const catalog = getCatalogState();
  const fileState = getFileState();
  const catalogContainer = getUIElement("mandartList");

  if (!catalogContainer) return;

  const matching = filterCatalog(catalog, getCatalogFilters());
  const labels = getCatalogLabels(catalog);
  const selected =
    fileState.source === "catalog"
      ? findCatalogSelection(catalog, fileState.currentFilename)
      : null;
  catalogContainer.innerHTML = "";
  const fragment = document.createDocumentFragment();
  for (const item of matching) {
    // WHY: Artwork cards are interactive controls. Native buttons support keyboard and touch.
    const card = document.createElement("button");
    card.type = "button";
    card.className = "mandart-item";
    const label = labels.get(item.id ?? item.mandart_url);
    card.setAttribute("aria-label", `Open artwork: ${label}`);
    card.setAttribute(
      "aria-pressed",
      String(selected?.mandart_url === item.mandart_url),
    );
    card.dataset.url = item.mandart_url;
    card.dataset.name = item.name;
    card.dataset.id = item.id ?? item.mandart_url;
    card.title = item.source_path ?? item.mandart_url;
    // WHY: Missing thumbnails must not make artwork inaccessible.
    const placeholder = document.createElement("span");
    placeholder.className = "gallery-preview-placeholder";
    placeholder.textContent = "Click to view this artwork";
    placeholder.hidden = Boolean(item.png_path);
    if (item.png_path) {
      const img = document.createElement("img");
      // WHY: Defer offscreen image requests and decoding. Never synthesize image filenames.
      img.loading = "lazy";
      img.decoding = "async";
      img.src = item.png_path;
      img.alt = item.name;
      img.onerror = () => {
        img.style.display = "none";
        placeholder.hidden = false;
      };
      card.appendChild(img);
    }
    card.appendChild(placeholder);
    // Add name display and preserve contributor attribution even when an image fails.
    const caption = document.createElement("span");
    caption.className = "gallery-card-caption";

    const name = document.createElement("span");
    name.className = "gallery-card-name";
    name.textContent = label;

    caption.appendChild(name);

    if (item.contributor?.name) {
      const contributor = document.createElement("span");
      contributor.className = "gallery-card-contributor";
      contributor.textContent = item.contributor.name;

      caption.appendChild(contributor);
    }

    card.appendChild(caption);
    fragment.appendChild(card);
  }
  catalogContainer.appendChild(fragment);

  if (getCatalogLoadState().status === "loaded") {
    // REQ: Distinguish empty filter results from loading failures.
    if (matching.length === 0) {
      const message = document.createElement("p");
      message.className = "gallery-empty";
      message.textContent =
        catalog.length === 0
          ? "No discoveries are currently available."
          : "No discoveries match your filters.";

      catalogContainer.appendChild(message);
    }

    const count =
      matching.length === catalog.length
        ? `${catalog.length} discoveries`
        : `${matching.length} of ${catalog.length} discoveries`;

    showStatus(count, matching.length === 0);
  }
}

/** Render loading state in the existing catalog modal. */
export function renderCatalogLoading() {
  const container = getUIElement("mandartList");
  if (!container) return;
  container.innerHTML = "";
  const message = document.createElement("div");
  message.className = "catalog-loading";
  message.textContent = "Loading catalog...";
  container.appendChild(message);
  showStatus("Loading discoveries...", true);
}

/** Render request failure separately from a successfully loaded empty catalog. */
export function renderCatalogError(
  message = "Unable to load discoveries. Reopen Gallery or focus the dropdown to retry.",
) {
  const container = getUIElement("mandartList");
  if (!container) return;
  container.innerHTML = "";
  const error = document.createElement("div");
  error.className = "catalog-error";
  error.textContent = message;
  container.appendChild(error);
  showStatus("Discoveries could not be loaded.", true);
}
