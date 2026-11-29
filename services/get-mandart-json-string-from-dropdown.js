// services/get-mandart-json-string-from-dropdown.js
// Loads a MandArt file from a dropdown selection.

import { getUIElement } from '../globals.js';
import { setCatalogSelection } from '../state/state-dropdown-file-select.js';
import { getMandartJsonStringFromUrl } from './get-mandart-json-string-from-url.js';

/**
 * Loads a MandArt file based on dropdown selection.
 * @returns {Promise<string|null>} JSON string of the selected file or null if failed.
 */
export async function getMandartJsonStringFromDropDown() {
    try {
        // WHY: The dropdown displays a human-readable label,
        //      but its value contains the URL of the file.
        const fileSelect = getUIElement('fileSelect');
        const selectedValue = fileSelect?.value;

        if (!selectedValue) {
            return null;
        }

        console.log("Dropdown selected value:", selectedValue);

        // WHY: Preserve the selected catalog artwork URL.
        setCatalogSelection(selectedValue);

        // WHY: Reuse the shared URL loading and validation service.
        const jsonString = await getMandartJsonStringFromUrl(selectedValue);

        if (!jsonString) {
            throw new Error(`Failed to fetch data from URL: ${selectedValue}`);
        }

        return jsonString;
    } catch (error) {
        console.error("ERROR FROM DROPDOWN:", error.message);
        return null;
    }
}
