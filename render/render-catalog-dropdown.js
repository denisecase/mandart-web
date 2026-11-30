// render/render-catalog-dropdown.js
import { getState, subscribeToStateChanges } from '../state/state-all.js';
import { getUIElement } from '../globals.js';
import { getCatalogLoadState } from '../state/state-catalog.js';
import { findCatalogSelection, getCatalogLabels } from '../utils/catalog-filters.js';

export function initRenderCatalogDropdown() {
    // Subscribe to all state changes.
    subscribeToStateChanges(renderCatalogDropdown);
    renderCatalogDropdown();
}

/** Rebuild options without guessing identity from a filename stem. */
export function renderCatalogOptions(fileSelect, catalog, fileState) {
    fileSelect.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = getCatalogLoadState().status === 'loaded' ? 'Select artwork' : 'Open to load discoveries';
    placeholder.disabled = true;
    fileSelect.appendChild(placeholder);
    const labels = getCatalogLabels(catalog);
    // If we have a file from local machine (not in catalog), retain its display label.
    if (fileState.source === 'local-machine') {
        const local = document.createElement('option');
        local.value = 'local-file';
        local.textContent = `Current: ${fileState.currentFilename}`;
        local.disabled = true;
        fileSelect.appendChild(local);
    }
    for (const item of catalog) {
        const option = document.createElement('option');
        option.value = item.mandart_url;
        option.textContent = labels.get(item.id ?? item.mandart_url);
        fileSelect.appendChild(option);
    }
    // REQ: Rebuilding the dropdown must preserve exact loaded artwork identity.
    const selected = fileState.source === 'catalog'
        ? findCatalogSelection(catalog, fileState.currentFilename) : null;
    fileSelect.value = selected?.mandart_url ?? (fileState.source === 'local-machine' ? 'local-file' : '');
    // Keep an idle/failed dropdown focusable so it can initiate or retry a request.
    fileSelect.disabled = getCatalogLoadState().status === 'loaded' && catalog.length === 0;
}

export function renderCatalogDropdown() {
    const fileSelect = getUIElement('fileSelect');
    if (!fileSelect) return;
    const state = getState();
    renderCatalogOptions(fileSelect, state.catalog, state.file);
}
