// models/FileState.js
// Defines the file state structure for MandArt Web
//
// Contract:
// - Preserve file identity, source, and loaded artwork metadata.
// - Preserve unsaved-change tracking.
// - Preserve independent copies of nested data.
// - Support portable JSON serialization.

export default class FileState {
    /**
     * @param {Object} data - File state values
     * @param {string} data.currentFilename - Name of the current file
     * @param {string|null} data.source - Source of the current file
     * @param {string|null} data.lastLoadedJson - Last loaded JSON string
     * @param {Object|null} data.lastLoaded - Last loaded file metadata
     * @param {boolean} data.isModified - Whether the file has unsaved changes
     * @param {Array} data.catalog - The loaded catalog of available files
     * @param {Object|null} data.selectedCatalogItem - The selected item from the catalog
     */
    constructor(data = {}) {
        this.currentFilename = data.currentFilename ?? "mandart";
        this.source = data.source ?? null;
        this.lastLoadedJson = data.lastLoadedJson ?? null;

        // REQ: Nested metadata must not share mutable references
        //      with the supplied input object.
        this.lastLoaded = structuredClone(data.lastLoaded ?? null);

        this.isModified = data.isModified ?? false;

        this.catalog = Array.isArray(data.catalog)
            ? structuredClone(data.catalog)
            : [];

        this.selectedCatalogItem = structuredClone(
            data.selectedCatalogItem ?? null
        );
    }

    /**
     * Converts the object into a JSON representation
     * @returns {Object} JSON-friendly object
     */
    toJSON() {
        // REQ: Return independent copies of nested metadata.
        return structuredClone({ ...this });
    }
}
