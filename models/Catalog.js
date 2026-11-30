// models/Catalog.js
// Defines the catalog structure for MandArt Web

export default class Catalog {
  /**
   * @param {Object} data - Catalog entry data
   * @param {string} data.name - Display name of the file
   * @param {string} data.mandart_url - URL for the MandArt file
   * @param {string} data.png_path - Path to the PNG thumbnail
   */
  constructor(data = {}) {
    this.name = data.name ?? "Unnamed Item";
    // REQ: Encode artwork URLs without encoding existing percent escapes.
    // WHY: Repeated model construction and state access must preserve URLs.
    this.mandart_url = data.mandart_url
      ? new URL(data.mandart_url).href
      : "";
    this.png_path = data.png_path ?? "";
    // REQ: Project only lightweight metadata; copy nested provenance independently.
    for (const key of ["id", "source_path", "source_url", "definition_sha256",
      "thumbnail_status", "thumbnail_evidence", "forms", "collections", "contributor",
      "source_organization", "organization_labels", "assigned_region", "computed_region",
      "assigned_region_evidence", "assigned_source_label", "mapping_status"]) {
      if (Object.hasOwn(data, key)) this[key] = structuredClone(data[key]);
    }
  }

  /**
   * Converts the object into a JSON representation
   * @returns {Object} JSON-friendly object
   */
  toJSON() {
    return structuredClone({ ...this });
  }
}
