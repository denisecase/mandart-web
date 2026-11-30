// Query state has no dependency on control design or placement.
import { eventBus } from "../utils/event-bus.js";
import { EMPTY_CATALOG_FILTERS } from "../utils/catalog-filters.js";

let filters = { ...EMPTY_CATALOG_FILTERS };
export function getCatalogFilters() { return { ...filters }; }
export function setCatalogFilters(updates) {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)
      || Object.entries(updates).some(([key, value]) => !(key in EMPTY_CATALOG_FILTERS) || typeof value !== "string")) return false;
  const next = { ...filters, ...updates };
  if (Object.keys(next).some((key) => next[key] !== filters[key])) {
    filters = next;
    eventBus.emit("catalog-filters-changed", getCatalogFilters());
  }
  return true;
}
export function clearCatalogFilters() { return setCatalogFilters(EMPTY_CATALOG_FILTERS); }
