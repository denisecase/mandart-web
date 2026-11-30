// wiring/wiring-modal-catalog.js
// Handles event wiring for the catalog modal.

import { getUIElement } from "../globals.js";
import { eventBus } from "../state/state-all.js";
import {
  getCatalogState,
  getCatalogLoadState,
} from "../state/state-catalog.js";
import {
  getCatalogFilters,
  setCatalogFilters,
} from "../state/state-catalog-filters.js";

import {
  chooseCatalogSurprise,
  getCatalogRegionCounts,
} from "../utils/catalog-filters.js";

import { createMandArtMap } from "../components/MandArtMap.js";
import { initGalleryFilterControls } from "../components/GalleryFilterControls.js";
import { fetchCatalog } from "../services/catalog-fetcher.js";
import { getMandartJsonStringFromUrl } from "../services/get-mandart-json-string-from-url.js";
import {
  renderCatalogUI,
  renderCatalogGrid,
  renderCatalogLoading,
  renderCatalogError,
} from "../render/render-catalog.js";

/**
 * Load artwork selected through the discovery catalog.
 *
 * REQ: Gallery and dropdown selection use the same loading service.
 * REQ: Preserve mathematical inputs and original artwork colors.
 *
 * @param {string} url - Selected artwork URL.
 * @returns {Promise<string|null>} Loaded MandArt definition.
 */
async function loadCatalogArtwork(url) {
  if (!url) {
    return null;
  }

  return await getMandartJsonStringFromUrl(url);
}

/**
 * **Initialize wiring for the Catalog Modal**
 */
export function initModalCatalogWiring() {
  console.log("🔗 Wiring: Initializing catalog modal events...");

  const catalogModal = getUIElement("catalogModal");
  const catalogCloseBtn = getUIElement("catalogCloseBtn");
  const mandartList = getUIElement("mandartList");

  if (!catalogModal || !catalogCloseBtn || !mandartList) {
    console.warn("Wiring: Missing elements for catalog modal.");
    return;
  }

  // === GALLERY FILTER CONTROLS ===

  const galleryFilters = initGalleryFilterControls();

  // === INTERACTIVE GALLERY MAP ===

  const mapSection = document.getElementById("galleryMapSection");
  const mapContainer = document.getElementById("galleryMapContainer");

  // WHY: Defer map construction and image loading until requested.
  let galleryMap = null;

  /**
   * Synchronize the map with shared Gallery filter state.
   */
  function syncGalleryMap() {
    if (
      !galleryMap ||
      !mapSection?.open ||
      getCatalogLoadState().status !== "loaded"
    ) {
      return;
    }

    const catalog = getCatalogState();
    const filters = getCatalogFilters();

    const counts = getCatalogRegionCounts(catalog, filters);

    galleryMap.setRegionCounts(counts);
    galleryMap.setSelectedRegion(filters.region || null);
  }

  /**
   * Initialize the map when first opened.
   */
  mapSection?.addEventListener("toggle", () => {
    if (!mapSection.open || !mapContainer) {
      return;
    }

    if (!galleryMap) {
      galleryMap = createMandArtMap({
        mode: "gallery",

        // REQ: The map and Gallery dropdown share filter state.
        onRegionSelect: (region) => {
          setCatalogFilters({
            region: region ?? "",
          });
        },
      });

      mapContainer.appendChild(galleryMap.element);
    }

    syncGalleryMap();
  });

  // Shared by Gallery and dropdown; fetchCatalog deduplicates concurrent requests.
  const ensureCatalog = async () => {
    if (getCatalogLoadState().status !== "loaded") {
      galleryFilters?.setReady(false);
      renderCatalogLoading();
    }

    try {
      await fetchCatalog();

      // REQ: Populate controls from current catalog metadata.
      galleryFilters?.setCatalog(getCatalogState());

      renderCatalogUI();
      syncGalleryMap();
    } catch (error) {
      console.error("ERROR Catalog Modal: Error loading catalog:", error);
      galleryFilters?.setReady(false);
      renderCatalogError();
    }
  };

  // REQ: Synchronize controls and map with shared filter state.
  // WHY: Filter changes must not rebuild the artwork dropdown.
  // REQ: Map and dropdown selections remain synchronized.
  eventBus.subscribe("catalog-filters-changed", () => {
    galleryFilters?.sync();

    if (getCatalogLoadState().status === "loaded") {
      renderCatalogGrid();
      syncGalleryMap();
    }
  });

  // Listen for 'request-catalog' event
  eventBus.subscribe("request-catalog", async () => {
    console.log("Catalog Modal: Received request-catalog event");

    // Show the modal
    catalogModal.style.display = "block";

    await ensureCatalog();
  });

  // WHY: Discover a random artwork without changing its
  //      original mathematical or artistic definition.

  const surpriseButton = document.getElementById("gallerySurpriseBtn");

  if (surpriseButton) {
    surpriseButton.addEventListener("click", async () => {
      const item = chooseCatalogSurprise(
        getCatalogState(),
        getCatalogFilters(),
      );
      if (!item) return;
      // REQ: Reuse the existing artwork loading service and the current matching set.
      catalogModal.style.display = "none";
      await loadCatalogArtwork(item.mandart_url);
    });
  }

  // Close button event
  catalogCloseBtn.addEventListener("click", () => {
    console.log("Catalog Modal: Close button clicked");
    catalogModal.style.display = "none";
  });

  // Click outside to close
  catalogModal.addEventListener("click", (event) => {
    if (event.target === catalogModal) {
      catalogModal.style.display = "none";
    }
  });

  mandartList.addEventListener("click", async (event) => {
    let target = event.target;

    // Find the mandart-item element if we clicked on a child
    while (target && !target.classList.contains("mandart-item")) {
      if (target === mandartList) return; // Clicked outside an item
      target = target.parentElement;
    }
    if (!target) return;
    const url = target.dataset.url;
    const name = target.dataset.name;
    if (!url) {
      console.error(`ERROR Catalog Modal: No URL for selected item`);
      return;
    }
    console.log(`Catalog Modal: Selected item: ${name}`);
    catalogModal.style.display = "none";
    const jsonString = await loadCatalogArtwork(url);

    if (!jsonString) {
      console.error(`ERROR Catalog Modal: Failed to load ${name}`);
      // Show error message to user
    }
  });

  const fileSelect = getUIElement("fileSelect");
  if (fileSelect) {
    // Focus/pointer interaction loads on demand; an error remains retryable.
    fileSelect.addEventListener("focus", ensureCatalog);
    fileSelect.addEventListener("pointerdown", ensureCatalog);
    fileSelect.addEventListener("change", async (event) => {
      const selectedValue = fileSelect.value;
      console.log(`Dropdown: Selection changed: ${selectedValue}`);
      if (!selectedValue) {
        console.log("Dropdown: No file selected. (Placeholder displayed)");
        return;
      }
      // Load the selected file from its URL
      const jsonString = await loadCatalogArtwork(selectedValue);
      if (!jsonString) {
        console.error(
          "ERROR Dropdown: Failed to load file from dropdown selection.",
        );
      }
    });
  }

  console.log("Catalog Modal: Wiring initialized");
}
