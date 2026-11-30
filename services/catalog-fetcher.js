// services/catalog-fetcher.js
// Reads the versioned discovery catalog without blocking initial artwork display.
import { JSON_CATALOG_PATH } from "../constants.js";
import { getCatalogState, setCatalogState, getCatalogLoadState, setCatalogLoadStatus } from "../state/state-catalog.js";
import { projectCatalog } from "./catalog-projector.js";
import { findCatalogSelection } from "../utils/catalog-filters.js";

/** Fetch once on success, share concurrent requests, and allow retry on failure. */
export function createCatalogFetcher({
  fetchImpl = (...args) => fetch(...args),
  getState = getCatalogState, setState = setCatalogState,
  getLoadState = getCatalogLoadState, setStatus = setCatalogLoadStatus,
} = {}) {
  let pending = null;
  return function fetchCatalog(catalogPath = JSON_CATALOG_PATH) {
    if (getLoadState().status === "loaded") return Promise.resolve(getState());
    if (!pending) {
      setStatus("loading");
      pending = Promise.resolve().then(async () => {
        const response = await fetchImpl(catalogPath);
        if (!response.ok) throw new Error(`Failed to fetch catalog (status ${response.status})`);
        const projected = projectCatalog(await response.json(), response.url || catalogPath);
        setState(projected);
        setStatus("loaded");
      }).catch((error) => {
        setStatus("error", error.message);
        throw error; // Failure is not an empty catalog.
      }).finally(() => { pending = null; });
    }
    // Each caller receives its own independent metadata snapshot.
    return pending.then(() => getState());
  };
}

export const fetchCatalog = createCatalogFetcher();

/** Resolve a selection by occurrence identity or exact URL, never a display name. */
export async function getUrlFromCatalogSelection(selection) {
  return findCatalogSelection(await fetchCatalog(), selection)?.mandart_url ?? null;
}
