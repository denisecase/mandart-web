// wiring/wiring-file-select-open.js
// Handles event wiring for the file selection dropdown.

import { eventBus } from '../state/state-all.js';
import { getUIElement } from '../globals.js';
import { getFileState } from '../state/state-file.js';
import { getCatalogState } from '../state/state-catalog.js';
import { findCatalogSelection } from '../utils/catalog-filters.js';

/**
 * Initialize wiring for the file selection dropdown.
 *
 * REQ: Dropdown option values are artwork URLs, not labels.
 * REQ: Preserve synchronization with loaded artwork.
 * REQ: Do not initiate duplicate artwork loading operations.
 *
 * OBS: User-initiated loading is handled by
 *      wiring-modal-catalog.js.
 *
 * @param {HTMLElement} [fileSelect] - The dropdown element.
 * @returns {Function} Cleanup function to unsubscribe listeners.
 */
export async function initFileSelectOpenWiring(fileSelect) {
    fileSelect = fileSelect || getUIElement('fileSelect');

    if (!fileSelect) {
        console.error("ERROR Wiring: 'fileSelect' dropdown not found.");
        return () => {};
    }

    console.log("Wiring: Initializing file selection dropdown...");

    const synchronizeSelection = () => {
        const state = getFileState();

        if (state.source !== 'catalog') {
            fileSelect.value = '';
            return;
        }

        // REQ: Loaded artwork identity is an exact URL, never a filename stem.
        const match = findCatalogSelection(getCatalogState(), state.currentFilename);
        fileSelect.value = match?.mandart_url ?? '';
    };

    const unsubscribe = eventBus.subscribe(
        'file-state-changed',
        synchronizeSelection
    );

    synchronizeSelection();

    return () => {
        unsubscribe();
    };
}

