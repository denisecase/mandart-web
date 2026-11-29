// models/CatalogSelection.js
// Represents a selected catalog item (selected file).
//
// Contract:
// - Preserve the selected artwork URL.
// - Represent no selection using null.
// - Support selection, replacement, and reset.
// - Support portable JSON serialization.

export default class CatalogSelection {
    /**
     * @param {Object} data - Catalog selection data.
     * @param {string|null} data.selectedFile - Selected artwork URL.
     */
    constructor({ selectedFile = null } = {}) {
        this.selectedFile = selectedFile;
    }

    /**
     * Get the selected catalog file.
     * @returns {string|null} Selected artwork URL.
     */
    getSelectedFile() {
        return this.selectedFile;
    }

    /**
     * Set the selected catalog file.
     * @param {string|null} fileUrl - Selected artwork URL.
     */
    setSelectedFile(fileUrl) {
        this.selectedFile = fileUrl;
    }

    /**
     * Reset the catalog selection.
     */
    resetSelection() {
        this.selectedFile = null;
    }

    /**
     * Convert the selection into a JSON representation.
     * @returns {Object} JSON-friendly object.
     */
    toJSON() {
        return {
            selectedFile: this.selectedFile,
        };
    }
}
