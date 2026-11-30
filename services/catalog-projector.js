// Project schema 2.0.0 into Gallery metadata, never into reconstructed artwork.
import Catalog from "../models/Catalog.js";

function requireValue(condition, message) {
  if (!condition) throw new Error(`Invalid discovery catalog: ${message}`);
}

function resolveAssetUrl(value, responseUrl) {
  requireValue(typeof value === "string" && value.length > 0, "missing asset URL");
  // REQ: Use the response URL (including redirects); do not re-encode percent escapes.
  const url = new URL(value, responseUrl);
  requireValue(["https:", "http:"].includes(url.protocol), "unsupported asset URL");
  return url.href;
}

function labels(value) {
  requireValue(Array.isArray(value), "missing classification labels");
  return value.map((item) => {
    requireValue(item && ["label", "basis", "source_path"].every(
      (key) => typeof item[key] === "string"), "invalid classification evidence");
    return { label: item.label, basis: item.basis, source_path: item.source_path };
  });
}

/** Validate the consumed schema contract and discard the large recursive definition trees. */
export function projectCatalog(document, responseUrl) {
  requireValue(document?.schema_version === "2.0.0", "unsupported schema version");
  requireValue(Array.isArray(document.assets) && Array.isArray(document.discoveries), "missing arrays");
  const assets = new Map();
  for (const asset of document.assets) {
    requireValue(asset && typeof asset.id === "string" && !assets.has(asset.id), "duplicate/invalid asset ID");
    assets.set(asset.id, asset);
  }
  const ids = new Set();
  const result = [];
  for (const entry of document.discoveries) {
    requireValue(entry && typeof entry.id === "string" && entry.id && !ids.has(entry.id), "duplicate/invalid occurrence ID");
    ids.add(entry.id);
    requireValue(["valid", "invalid"].includes(entry.parse_status), "invalid parse status");
    if (entry.parse_status === "invalid") continue; // Not openable; retained upstream in diagnostics.
    const asset = assets.get(entry.definition_asset_id);
    requireValue(asset?.kind === "definition" && asset.id === entry.id && typeof asset.path === "string", "missing definition asset");
    requireValue(typeof entry.name === "string" && /^[0-9a-f]{64}$/.test(entry.definition_sha256)
      && asset.sha256 === entry.definition_sha256, "invalid definition metadata");
    const url = resolveAssetUrl(entry.definition_url, responseUrl);
    requireValue(url === resolveAssetUrl(asset.url, responseUrl), "definition URL mismatch");
    const annotations = entry.annotations;
    requireValue(annotations && Array.isArray(annotations.source_organization)
      && annotations.source_organization.every((p) => typeof p === "string"), "missing source organization");
    const contributor = annotations.contributor;
    requireValue(contributor === null || (contributor && ["id", "name", "evidence", "basis"].every(
      (key) => typeof contributor[key] === "string")), "invalid contributor");
    const thumbnail = entry.thumbnail;
    requireValue(thumbnail && ["explicit", "same-directory-stem", "missing", "ambiguous", "invalid-explicit"].includes(thumbnail.status), "invalid thumbnail status");
    let thumbnailUrl = "";
    if (["explicit", "same-directory-stem"].includes(thumbnail.status)) {
      const image = assets.get(thumbnail.image_id);
      requireValue(image?.kind === "image", "missing associated image");
      thumbnailUrl = resolveAssetUrl(thumbnail.url, responseUrl);
      requireValue(thumbnailUrl === resolveAssetUrl(image.url, responseUrl), "thumbnail URL mismatch");
    }
    result.push(new Catalog({
      id: entry.id, name: entry.name, source_path: asset.path,
      source_url: url, mandart_url: url, definition_sha256: entry.definition_sha256,
      png_path: thumbnailUrl, thumbnail_status: thumbnail.status,
      thumbnail_evidence: thumbnail.evidence ?? "",
      forms: labels(annotations.forms), collections: labels(annotations.collections),
      organization_labels: labels(annotations.organization_labels),
      source_organization: annotations.source_organization,
      contributor, assigned_region: entry.location?.assigned_region ?? annotations.assigned_region,
      assigned_region_evidence: annotations.assigned_region_evidence,
      assigned_source_label: annotations.assigned_source_label,
      computed_region: entry.location?.computed_region ?? null,
      mapping_status: entry.location?.status ?? null,
    }));
  }
  return result.sort((a, b) => a.name.localeCompare(b.name) || a.source_path.localeCompare(b.source_path));
}
