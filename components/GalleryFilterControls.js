// ============================================================
// components/GalleryFilterControls.js
// ============================================================
// WHAT: Interactive discovery Gallery filter controls.
//
// WHY: Support artistic and mathematical discovery without
//      requiring visitors to understand the underlying mathematics.
//
// REQ: Derive filter options from authoritative catalog metadata.
// REQ: Preserve filter selections when reopening the Gallery.
// REQ: Support explicitly unclassified discoveries.
// REQ: Preserve contributor identity independently of display name.
// REQ: Use shared catalog filter state as the source of truth.
//
// OBS: Filtering logic lives in utils/catalog-filters.js.
// OBS: Filter state lives in state/state-catalog-filters.js.
// OBS: Rendering is coordinated by wiring-modal-catalog.js.
// ============================================================

import {
  getCatalogFilters,
  setCatalogFilters,
  clearCatalogFilters,
} from "../state/state-catalog-filters.js";

import {
  filterCatalog,
  getCatalogFilterOptions,
  UNCLASSIFIED,
} from "../utils/catalog-filters.js";

// === CONTROL CONFIGURATION ===

const FILTER_CONTROLS = [
  {
    key: "form",
    optionsKey: "forms",
    id: "galleryFormFilter",
    placeholder: "All forms",
    unclassified: "Unclassified",
  },
  {
    key: "region",
    optionsKey: "regions",
    id: "galleryRegionFilter",
    placeholder: "All regions",
    unclassified: "Unmapped",
  },
  {
    key: "collection",
    optionsKey: "collections",
    id: "galleryCollectionFilter",
    placeholder: "All collections",
    unclassified: "Unclassified",
  },
  {
    key: "contributor",
    optionsKey: "contributors",
    id: "galleryContributorFilter",
    placeholder: "All contributors",
    unclassified: "Unknown contributor",
  },
];

// WHY: Prevent duplicate event listeners.
const initializedControls = new WeakMap();

/**
 * Initialize the Gallery filter controls.
 *
 * @returns {Object|null} Gallery filter controller.
 */
export function initGalleryFilterControls() {
  const search = document.getElementById("gallerySearchInput");
  const clear = document.getElementById("galleryClearFiltersBtn");

  if (!search || !clear) {
    return null;
  }

  if (initializedControls.has(search)) {
    return initializedControls.get(search);
  }

  const selects = FILTER_CONTROLS.map((config) => ({
    ...config,
    element: document.getElementById(config.id),
  }));

  if (selects.some(({ element }) => !element)) {
    return null;
  }

  let ready = false;

  // WHY: Faceted counts reflect the other active filters.
  let catalog = [];
  let availableOptions = null;

  /**
   * Create a native select option.
   */
  function createOption(value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }

  /**
   * Synchronize the controls with shared filter state.
   *
   * REQ: External interactions, including the future region map,
   *      must be reflected in the Gallery controls.
   */
  function sync() {
    const filters = getCatalogFilters();

    if (search.value !== filters.search) {
      search.value = filters.search;
    }

    search.classList.toggle("is-active", filters.search !== "");

    // REQ: Recalculate available counts when any filter changes.
    if (availableOptions) {
      updateOptions(filters);
    }

    for (const { key, element } of selects) {
      element.value = filters[key];

      element.classList.toggle("is-active", filters[key] !== "");
    }

    clear.disabled =
      !ready || Object.values(filters).every((value) => value === "");
  }

  /**
   * Enable or disable controls according to catalog availability.
   */
  function setReady(value) {
    ready = value;
    search.disabled = !ready;

    for (const { element } of selects) {
      element.disabled = !ready || element.options.length <= 1;
    }

    sync();
  }

  /**
   * Update classification options and their matching counts.
   *
   * WHY: Faceted counts help visitors understand how their
   *      current search and selections restrict discovery.
   *
   * REQ: Exclude the current facet from its own count.
   * REQ: Retain zero-count options for discoverability.
   * REQ: Preserve active selections until explicitly cleared.
   *
   * @param {Object} filters - Current Gallery filters.
   */
  function updateOptions(filters) {
    for (const config of selects) {
      const { key, optionsKey, element, placeholder, unclassified } = config;

      // WHY: Show alternatives within this facet while
      //      respecting every other active filter.
      const facetFilters = {
        ...filters,
        [key]: "",
      };

      const candidates = filterCatalog(catalog, facetFilters);

      const fragment = document.createDocumentFragment();

      fragment.appendChild(
        createOption("", `${placeholder} (${candidates.length})`),
      );

      /**
       * Append a classification option with its matching count.
       */
      function appendCountedOption(value, label) {
        const matching = filterCatalog(candidates, {
          [key]: value,
        }).length;

        const option = createOption(value, `${label} (${matching})`);

        // REQ: Preserve an active selection even if another
        //      filter causes its matching count to become zero.
        option.disabled = matching === 0 && filters[key] !== value;

        fragment.appendChild(option);
      }

      for (const item of availableOptions[optionsKey]) {
        // REQ: Contributor IDs are selection values.
        //      Contributor names are presentation labels.
        const value = key === "contributor" ? item.id : item;

        const label = key === "contributor" ? item.name : item;

        appendCountedOption(value, label);
      }

      if (availableOptions.unclassified[key]) {
        appendCountedOption(UNCLASSIFIED, unclassified);
      }

      element.replaceChildren(fragment);
      element.value = filters[key];
    }
  }

  /**
   * Populate available options from authoritative catalog metadata.
   *
   * @param {Array<Object>} discoveries - Available discoveries.
   */
  function setCatalog(discoveries) {
    catalog = discoveries;
    availableOptions = getCatalogFilterOptions(catalog);

    updateOptions(getCatalogFilters());
    setReady(true);
  }

  // === EVENT WIRING ===

  search.addEventListener("input", () => {
    setCatalogFilters({
      search: search.value,
    });
  });

  for (const { key, element } of selects) {
    element.addEventListener("change", () => {
      setCatalogFilters({
        [key]: element.value,
      });
    });
  }

  clear.addEventListener("click", () => {
    clearCatalogFilters();
    search.focus();
  });

  const controller = {
    sync,
    setReady,
    setCatalog,
  };

  initializedControls.set(search, controller);

  setReady(false);

  return controller;
}
