// Reusable Gallery queries. Filter controls and their placement are deliberately deferred.
export const UNCLASSIFIED = "__unclassified__";
export const EMPTY_CATALOG_FILTERS = Object.freeze({ search: "", form: "", region: "", collection: "", contributor: "" });

const labels = (items) => (items ?? []).map((item) => item.label);
const regions = (item) => [...new Set([item.assigned_region, item.computed_region].filter(Boolean))];
const matches = (values, filter) => !filter || (filter === UNCLASSIFIED ? values.length === 0 : values.includes(filter));

/** Apply AND across categories; region matches either explicitly assigned or computed region. */
export function filterCatalog(catalog, filters = EMPTY_CATALOG_FILTERS) {
  const terms = (filters.search ?? "").trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return catalog.filter((item) => {
    const text = [item.name, item.source_path, ...(item.source_organization ?? []),
      ...labels(item.forms), ...labels(item.collections), ...regions(item), item.contributor?.name]
      .filter(Boolean).join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term))
      && matches(labels(item.forms), filters.form)
      && matches(regions(item), filters.region)
      && matches(labels(item.collections), filters.collection)
      && matches(item.contributor ? [item.contributor.id] : [], filters.contributor);
  });
}

/** Derive available values from metadata, preserving contributor IDs separately from labels. */
export function getCatalogFilterOptions(catalog) {
  const values = (extract) => [...new Set(catalog.flatMap(extract))].sort();
  const contributors = new Map(catalog.filter((item) => item.contributor)
    .map((item) => [item.contributor.id, { id: item.contributor.id, name: item.contributor.name }]));
  return {
    forms: values((item) => labels(item.forms)), regions: values(regions),
    collections: values((item) => labels(item.collections)),
    contributors: [...contributors.values()].sort((a, b) => a.name.localeCompare(b.name)),
    unclassified: {
      form: catalog.some((item) => !item.forms?.length),
      region: catalog.some((item) => !regions(item).length),
      collection: catalog.some((item) => !item.collections?.length),
      contributor: catalog.some((item) => !item.contributor),
    },
  };
}

/** Pick from the same matching set used to render the Gallery. */
export function chooseCatalogSurprise(catalog, filters, random = Math.random) {
  const matching = filterCatalog(catalog, filters);
  return matching.length ? matching[Math.min(matching.length - 1, Math.floor(random() * matching.length))] : null;
}

/** Match only occurrence identity or exact URL; names and filename stems are never keys. */
export function findCatalogSelection(catalog, selection) {
  return catalog.find((item) => selection && (item.id === selection || item.mandart_url === selection)) ?? null;
}

/** Disambiguate duplicate names with source paths while retaining the artist's original name. */
export function getCatalogLabels(catalog) {
  const counts = new Map();
  for (const item of catalog) counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
  return new Map(catalog.map((item) => [item.id ?? item.mandart_url,
    counts.get(item.name) > 1 ? `${item.name} — ${item.source_path ?? item.mandart_url}` : item.name]));
}
