// Regression fixtures are excerpts of the published schema 2.0.0 catalog.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Catalog from "../models/Catalog.js";
import { projectCatalog } from "../services/catalog-projector.js";
import { createCatalogFetcher } from "../services/catalog-fetcher.js";
import {
  filterCatalog,
  getCatalogFilterOptions,
  chooseCatalogSurprise,
  findCatalogSelection,
  getCatalogLabels,
  UNCLASSIFIED,
} from "../utils/catalog-filters.js";
import {
  getCatalogFilters,
  setCatalogFilters,
  clearCatalogFilters,
} from "../state/state-catalog-filters.js";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/discovery-catalog.json", import.meta.url)),
);
const base =
  "https://raw.githubusercontent.com/denisecase/MandArt-Discoveries/main/generated/catalog/catalog.json";
const data = () => structuredClone(fixture);
const projected = () => projectCatalog(data(), base);
const response = (body = data(), url = base) => ({
  ok: true,
  url,
  json: async () => body,
});

function harness(fetchImpl) {
  let entries = [];
  let status = { status: "idle", error: null };
  return {
    load: createCatalogFetcher({
      fetchImpl,
      getState: () => entries.map((item) => new Catalog(item)),
      setState: (items) => {
        entries = items.map((item) => new Catalog(item));
      },
      getLoadState: () => ({ ...status }),
      setStatus: (phase, error = null) => {
        status = { status: phase, error };
      },
    }),
    status: () => ({ ...status }),
  };
}

for (const version of [undefined, null, "1.0.0", "2.1.0"]) {
  test(`reject unsupported catalog schema ${version}`, () => {
    assert.throws(
      () => projectCatalog({ ...data(), schema_version: version }, base),
      /schema version/,
    );
  });
}

test("published catalog entries project source paths, hashes, classifications, and attribution", () => {
  const entries = projected();
  assert.equal(entries.length, fixture.discoveries.length);
  const diamond = entries.find((item) => item.name === "Diamond1");
  assert.equal(diamond.forms[0].label, "Diamonds");
  assert.equal(diamond.forms[0].source_path, "brucehjohnson/Diamonds");
  assert.equal(diamond.contributor.name, "Bruce H. Johnson");
  assert.equal(diamond.computed_region, "Kb02");
  assert.equal(diamond.assigned_region, null);
  assert.equal(diamond.mapping_status, "mapped");
  assert.match(diamond.source_path, /Diamonds\/Diamond1.mandart$/);
  assert.match(diamond.definition_sha256, /^[0-9a-f]{64}$/);
  for (const item of entries) {
    assert.ok(!("definition_tree" in item));
    assert.ok(!("numeric_parameters" in item));
    assert.equal(item.source_url, item.mandart_url);
    assert.ok(
      item.mandart_url.startsWith(
        "https://raw.githubusercontent.com/denisecase/MandArt-Discoveries/main/",
      ),
    );
  }
});

test("redirected response URL is the asset resolution base", async () => {
  const redirected =
    "https://example.com/revision/generated/catalog/catalog.json";
  const h = harness(async () => response(data(), redirected));
  const entries = await h.load("https://other.example/request.json");
  assert.equal(
    entries[0].mandart_url,
    new URL(
      fixture.discoveries.find((d) => d.id === entries[0].id).definition_url,
      redirected,
    ).href,
  );
});

for (const path of [
  "Art%20space.mandart",
  "%CE%A9.mandart",
  "literal%2520.mandart",
  "percent%25%23%3F.mandart",
]) {
  test(`URL resolution preserves ${path} through model and state snapshots`, () => {
    const input = data();
    const entry = input.discoveries[0];
    entry.definition_url = "../../brucehjohnson/" + path;
    input.assets.find((a) => a.id === entry.definition_asset_id).url =
      entry.definition_url;
    const item = projectCatalog(input, base).find((d) => d.id === entry.id);
    const expected =
      "https://raw.githubusercontent.com/denisecase/MandArt-Discoveries/main/brucehjohnson/" +
      path;
    assert.equal(item.mandart_url, expected);
    assert.equal(new Catalog(new Catalog(item).toJSON()).mandart_url, expected);
  });
}

test("missing and ambiguous images stay absent even if candidate URLs are present", () => {
  const input = data();
  for (const d of input.discoveries.filter((d) =>
    ["missing", "ambiguous"].includes(d.thumbnail.status),
  )) {
    d.thumbnail.url = "https://example.com/do-not-guess.png";
  }
  const entries = projectCatalog(input, base);
  assert.ok(
    entries
      .filter((d) => ["missing", "ambiguous"].includes(d.thumbnail_status))
      .every((d) => d.png_path === "" && d.mandart_url),
  );
});

test("explicit image association is used without deriving a name", () => {
  const input = data();
  const d = input.discoveries[0];
  d.thumbnail.status = "explicit";
  d.thumbnail.url = "../../elsewhere/Preview%20chosen.jpg";
  input.assets.find((a) => a.id === d.thumbnail.image_id).url = d.thumbnail.url;
  const item = projectCatalog(input, base).find((item) => item.id === d.id);
  assert.equal(item.png_path, new URL(d.thumbnail.url, base).href);
  assert.equal(item.thumbnail_status, "explicit");
});

test("duplicate display names preserve independent identities and labels", () => {
  const entries = projected();
  const twins = entries.filter((d) => d.name === "Frame19");
  assert.equal(twins.length, 2);
  assert.notEqual(twins[0].id, twins[1].id);
  assert.notEqual(twins[0].mandart_url, twins[1].mandart_url);
  const labels = getCatalogLabels(entries);
  assert.notEqual(labels.get(twins[0].id), labels.get(twins[1].id));
  assert.equal(findCatalogSelection(entries, "Frame19"), null);
  assert.equal(findCatalogSelection(entries, twins[1].id), twins[1]);
  assert.equal(findCatalogSelection(entries, twins[1].mandart_url), twins[1]);
});

test("nested catalog snapshots and toJSON remain independent across occurrences", async () => {
  const state = await import("../state/state-catalog.js?advanced-snapshots");
  const entries = projected();
  assert.equal(state.setCatalogState(entries), true);
  const first = state.getCatalogState();
  const item = first.find((d) => d.name === "Diamond1");
  item.forms[0].label = "changed";
  item.contributor.name = "changed";
  item.source_organization.push("changed");
  const json = state
    .getCatalogState()
    .find((d) => d.name === "Diamond1")
    .toJSON();
  json.forms[0].source_path = "changed";
  const fresh = state.getCatalogState().find((d) => d.name === "Diamond1");
  assert.equal(fresh.forms[0].label, "Diamonds");
  assert.equal(fresh.contributor.name, "Bruce H. Johnson");
  assert.equal(fresh.forms[0].source_path, "brucehjohnson/Diamonds");
  assert.ok(!fresh.source_organization.includes("changed"));
  assert.equal(
    entries.find((d) => d.name === "Diamond1").forms[0].label,
    "Diamonds",
  );
});

test("request controller is lazy and shares concurrent requests with independent results", async () => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const h = harness(async () => {
    calls++;
    await gate;
    return response();
  });
  assert.equal(calls, 0);
  const first = h.load();
  const second = h.load();
  assert.equal(h.status().status, "loading");
  await Promise.resolve();
  assert.equal(calls, 1);
  release();
  const [a, b] = await Promise.all([first, second]);
  a[0].contributor.name = "changed";
  assert.notEqual(a[0].contributor.name, b[0].contributor.name);
  assert.equal(h.status().status, "loaded");
  await h.load();
  assert.equal(calls, 1);
});

for (const failure of ["http", "network", "json", "schema", "synchronous"]) {
  test(`catalog ${failure} failure is not empty success and permits retry`, async () => {
    let calls = 0;
    const h = harness(() => {
      calls++;
      if (calls > 1) return response();
      if (failure === "http") return { ok: false, status: 503 };
      if (failure === "network") return Promise.reject(new Error("offline"));
      if (failure === "json")
        return {
          ok: true,
          url: base,
          json: async () => {
            throw new SyntaxError("bad JSON");
          },
        };
      if (failure === "schema") return response({ schema_version: "1.0.0" });
      throw new Error("synchronous");
    });
    await assert.rejects(h.load());
    assert.equal(h.status().status, "error");
    assert.ok(h.status().error);
    assert.ok((await h.load()).length > 0);
    assert.equal(h.status().status, "loaded");
    assert.equal(h.status().error, null);
    assert.equal(calls, 2);
  });
}

test("loaded empty catalog is cached and distinguishable from failure", async () => {
  let calls = 0;
  const h = harness(async () => {
    calls++;
    return response({ ...data(), assets: [], discoveries: [] });
  });
  assert.deepEqual(await h.load(), []);
  assert.deepEqual(h.status(), { status: "loaded", error: null });
  assert.deepEqual(await h.load(), []);
  assert.equal(calls, 1);
});

test("invalid definitions are excluded without reconstructing original files", () => {
  const input = data();
  input.discoveries[0].parse_status = "invalid";
  assert.equal(
    projectCatalog(input, base).length,
    input.discoveries.length - 1,
  );
});

test("malformed or duplicate occurrence references fail validation", () => {
  const input = data();
  input.discoveries.push(input.discoveries[0]);
  assert.throws(() => projectCatalog(input, base), /occurrence ID/);
  const broken = data();
  broken.discoveries[0].definition_asset_id = "absent";
  assert.throws(() => projectCatalog(broken, base), /definition asset/);
});

test("filter categories combine with AND and values come from metadata", () => {
  const entries = projected();
  const custom = new Catalog({
    ...entries[0].toJSON(),
    id: "custom",
    name: "New named discovery",
    forms: [{ label: "New form", basis: "directory", source_path: "new" }],
    collections: [
      { label: "New collection", basis: "directory", source_path: "new" },
    ],
    contributor: { id: "artist", name: "New Artist" },
    assigned_region: "Ab01",
    computed_region: "Bc02",
  });
  const all = [...entries, custom];
  const query = {
    search: "new named",
    form: "New form",
    collection: "New collection",
    region: "Bc02",
    contributor: "artist",
  };
  assert.deepEqual(filterCatalog(all, query), [custom]);
  assert.deepEqual(filterCatalog(all, { ...query, region: "Ab01" }), [custom]);
  assert.deepEqual(
    filterCatalog(all, { ...query, contributor: "brucehjohnson" }),
    [],
  );
  const options = getCatalogFilterOptions(all);
  assert.ok(options.forms.includes("New form"));
  assert.ok(options.collections.includes("New collection"));
  assert.ok(
    options.regions.includes("Ab01") && options.regions.includes("Bc02"),
  );
  assert.ok(
    options.contributors.some(
      (c) => c.id === "artist" && c.name === "New Artist",
    ),
  );
});

test("unclassified discoveries are visible and can be queried explicitly", () => {
  const entry = new Catalog({
    id: "unclassified",
    name: "No labels",
    mandart_url: "https://example.com/a.mandart",
    forms: [],
    collections: [],
    contributor: null,
    assigned_region: null,
    computed_region: null,
  });
  assert.deepEqual(filterCatalog([entry]), [entry]);
  assert.deepEqual(
    filterCatalog([entry], {
      form: UNCLASSIFIED,
      collection: UNCLASSIFIED,
      region: UNCLASSIFIED,
      contributor: UNCLASSIFIED,
    }),
    [entry],
  );
  assert.equal(getCatalogFilterOptions([entry]).unclassified.form, true);
});

test("Surprise selects only matching discoveries, including missing thumbnails", () => {
  const entries = projected();
  const filters = { search: "DMC1" };
  assert.equal(chooseCatalogSurprise(entries, filters, () => 0).name, "DMC1");
  assert.equal(chooseCatalogSurprise(entries, filters, () => 0).png_path, "");
  assert.equal(
    chooseCatalogSurprise(entries, { search: "no such discovery" }),
    null,
  );
});

test("filter snapshots and clearing are independent of visual controls", () => {
  clearCatalogFilters();
  assert.equal(
    setCatalogFilters({ form: "Diamonds", search: "diamond" }),
    true,
  );
  const snapshot = getCatalogFilters();
  snapshot.form = "changed";
  assert.equal(getCatalogFilters().form, "Diamonds");
  assert.equal(setCatalogFilters({ unexpected: "value" }), false);
  clearCatalogFilters();
  assert.ok(Object.values(getCatalogFilters()).every((value) => value === ""));
});

test("application startup does not await catalog fetching", () => {
  const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");

  // REQ: Background catalog fetching must not block startup.
  assert.doesNotMatch(source, /\bawait\s+fetchCatalog\s*\(/);

  // REQ: Load the default artwork during initialization.
  assert.match(
    source,
    /\bawait\s+getMandartJsonStringFromUrl\s*\(\s*DEFAULT_MANDART_FILE_URL\s*,?\s*\)/,
  );
});
