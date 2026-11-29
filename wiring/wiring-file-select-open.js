// wiring/wiring-file-select-open.js
// Handles event wiring for the file selection dropdown.

import { eventBus } from '../state/state-all.js';
import { getUIElement } from '../globals.js';
import { getFileState } from '../state/state-file.js';
import { getCatalogState } from '../state/state-catalog.js';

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

        // WHY: File metadata may contain the filename stem
        //      while catalog option values contain full URLs.
        const matches = getCatalogState().filter(item =>
            item.mandart_url === state.currentFilename ||
            item.name === state.currentFilename
        );

        // REQ: Do not select an ambiguous filename match.
        fileSelect.value =
            matches.length === 1 ? matches[0].mandart_url : '';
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

/**
 * Updates the dropdown based on the latest catalog state.
 * @param {HTMLElement} fileSelect - The dropdown element.
 */
function updateDropdown(fileSelect) {
    const catalog = getCatalogState();
    console.log('Catalog:', catalog);  // Log the catalog data for debugging

    fileSelect.innerHTML = ''; // reset

    // Add default option "(Select File)"
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '(Select File)';
    defaultOption.disabled = true;
    defaultOption.selected = true;
    fileSelect.appendChild(defaultOption);

    // Populate dropdown with catalog items.
    catalog.forEach(item => {
        const option = document.createElement('option');
        option.value = item.value || item.mandart_url;
        option.textContent = item.name;
        fileSelect.appendChild(option);
    });

    // If a defaultFileUrl is provided, try to sync it with the catalog.
    if (defaultFileUrlStem) {
        const matchingItem = catalog.find(item => item.mandart_url === defaultFileUrlStem || item.name === defaultFileUrlStem);
        if (matchingItem) {
            syncDropdownSelection(fileSelect, matchingItem.name);
            console.log(`Wiring: Dropdown synced with default selection - ${matchingItem.name}`);
        }
    }

    console.log("Wiring: Dropdown updated with catalog items.");
}

/**
 * Syncs dropdown selection when an item is selected from the catalog modal.
 * @param {HTMLElement} fileSelect - The dropdown element.
 * @param {string} selectedItemName - The name (or identifier) of the selected catalog item.
 */
function syncDropdownSelection(fileSelect, selectedItemName) {
    Array.from(fileSelect.options).forEach((option, index) => {
        if (option.textContent === selectedItemName) {
            fileSelect.selectedIndex = index;
            console.log(`Wiring: Dropdown synced with catalog selection - ${selectedItemName}`);
        }
    });
}

/**
 * Resets the dropdown when a file is loaded externally (e.g., from URL or local file).
 * @param {HTMLElement} fileSelect - The dropdown element.
 */
function resetDropdown(fileSelect) {
    console.log("🔄 Wiring: Resetting file selection dropdown.");
    // Reset to the default option.
    fileSelect.selectedIndex = 0;
}
