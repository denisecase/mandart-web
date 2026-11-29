// ============================================================
// tests/state-file.test.js
// ============================================================
// WHAT: Verify MandArt file state and the FileState model.
//
// WHY: Reliable file state preserves artwork identity,
//      source information, and unsaved-change tracking.
//
// REQ: Preserve file metadata and loaded JSON.
// REQ: Protect nested data from unintended mutation.
// REQ: Validate partial updates before committing changes.
// REQ: Notify subscribers only when state changes.
// REQ: Preserve independent subscriber snapshots.
// REQ: Restore model defaults when resetting state.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import FileState from "../models/FileState.js";
import { eventBus } from "../utils/event-bus.js";

import {
    getFileState,
    getCurrentFilename,
    getFileLabel,
    setCurrentFilename,
    updateFileState,
    resetFileState,
    subscribeToFileState,
} from "../state/state-file.js";

// === Test Fixtures ===

function makeDefaultFileState() {
    return {
        currentFilename: "mandart",
        source: null,
        lastLoadedJson: null,
        lastLoaded: null,
        isModified: false,
        catalog: [],
        selectedCatalogItem: null,
    };
}

function makeFileState() {
    return {
        currentFilename: "Discovery.mandart",
        source: "catalog",
        lastLoadedJson: '{"name":"Discovery"}',
        lastLoaded: {
            filename: "Discovery.mandart",
            shapeInputs: {
                image_width: 800,
                image_height: 600,
                scale: 100,
            },
            colorInputs: {
                hues: [
                    [1, 255, 0, 0],
                    [2, 0, 0, 255],
                ],
            },
        },
        isModified: false,
        catalog: [
            {
                name: "Discovery",
                mandart_url: "Discovery.mandart",
            },
        ],
        selectedCatalogItem: {
            name: "Discovery",
        },
    };
}

// WHY: The module maintains shared state.
// REQ: Each test begins with a known baseline.
beforeEach(() => {
    resetFileState();
});

// === FileState Model ===

test("FileState provides expected defaults", () => {
    const state = new FileState();

    assert.deepEqual(
        state.toJSON(),
        makeDefaultFileState(),
    );
});

test("FileState preserves supplied properties", () => {
    const original = makeFileState();
    const state = new FileState(original);

    assert.deepEqual(state.toJSON(), original);
});

test("FileState preserves defaults for omitted properties", () => {
    const state = new FileState({
        currentFilename: "Artwork.mandart",
    });

    assert.deepEqual(state.toJSON(), {
        ...makeDefaultFileState(),
        currentFilename: "Artwork.mandart",
    });
});

test("FileState preserves file source", () => {
    for (const source of [
        "catalog",
        "local",
        "url",
        null,
    ]) {
        const state = new FileState({ source });

        assert.equal(state.source, source);
    }
});

test("FileState preserves loaded JSON strings", () => {
    const json = '{"name":"Discovery"}';

    const state = new FileState({
        lastLoadedJson: json,
    });

    assert.equal(state.lastLoadedJson, json);
});

test("FileState preserves unsaved-change tracking", () => {
    const state = new FileState({
        isModified: true,
    });

    assert.equal(state.isModified, true);
});

test("FileState copies nested artwork metadata", () => {
    const original = makeFileState();
    const state = new FileState(original);

    original.lastLoaded.shapeInputs.scale = 999;
    original.lastLoaded.colorInputs.hues[0][1] = 100;

    assert.equal(
        state.lastLoaded.shapeInputs.scale,
        100,
    );

    assert.equal(
        state.lastLoaded.colorInputs.hues[0][1],
        255,
    );
});

test("FileState copies catalog entries", () => {
    const original = makeFileState();
    const state = new FileState(original);

    original.catalog[0].name = "Modified";

    assert.equal(
        state.catalog[0].name,
        "Discovery",
    );
});

test("FileState copies selected catalog metadata", () => {
    const original = makeFileState();
    const state = new FileState(original);

    original.selectedCatalogItem.name = "Modified";

    assert.equal(
        state.selectedCatalogItem.name,
        "Discovery",
    );
});

test("FileState default arrays are independent", () => {
    const first = new FileState();
    const second = new FileState();

    first.catalog.push({ name: "Discovery" });

    assert.deepEqual(second.catalog, []);
});

test("FileState toJSON returns independent nested data", () => {
    const state = new FileState(makeFileState());
    const json = state.toJSON();

    json.lastLoaded.shapeInputs.scale = 999;
    json.catalog[0].name = "Modified";
    json.selectedCatalogItem.name = "Modified";

    assert.equal(
        state.lastLoaded.shapeInputs.scale,
        100,
    );

    assert.equal(state.catalog[0].name, "Discovery");

    assert.equal(
        state.selectedCatalogItem.name,
        "Discovery",
    );
});

test("FileState supports JSON round-trip serialization", () => {
    const original = new FileState(makeFileState());

    const restored = new FileState(
        JSON.parse(JSON.stringify(original)),
    );

    assert.deepEqual(
        restored.toJSON(),
        original.toJSON(),
    );
});

// === State Access ===

test("getFileState returns expected defaults", () => {
    assert.deepEqual(
        getFileState().toJSON(),
        makeDefaultFileState(),
    );
});

test("getFileState returns a FileState instance", () => {
    assert.ok(getFileState() instanceof FileState);
});

test("getFileState returns independent instances", () => {
    const first = getFileState();
    const second = getFileState();

    assert.notEqual(first, second);
    assert.deepEqual(first, second);
});

test("file state snapshots protect nested metadata", () => {
    updateFileState(makeFileState());

    const snapshot = getFileState();

    snapshot.currentFilename = "Modified";
    snapshot.lastLoaded.shapeInputs.scale = 999;
    snapshot.lastLoaded.colorInputs.hues[0][1] = 100;
    snapshot.catalog[0].name = "Modified";
    snapshot.selectedCatalogItem.name = "Modified";

    assert.deepEqual(
        getFileState().toJSON(),
        makeFileState(),
    );
});

// === Filename and Display Label ===

test("getCurrentFilename returns the default filename", () => {
    assert.equal(getCurrentFilename(), "mandart");
});

test("setCurrentFilename updates the filename", () => {
    assert.equal(
        setCurrentFilename("Artwork.mandart"),
        true,
    );

    assert.equal(
        getCurrentFilename(),
        "Artwork.mandart",
    );
});

test("setCurrentFilename preserves other file properties", () => {
    updateFileState(makeFileState());

    setCurrentFilename("Another.mandart");

    assert.deepEqual(getFileState().toJSON(), {
        ...makeFileState(),
        currentFilename: "Another.mandart",
    });
});

test("getFileLabel preserves local filenames", () => {
    setCurrentFilename("Artwork.mandart");

    assert.equal(
        getFileLabel(),
        "Artwork.mandart",
    );
});

test("getFileLabel extracts the filename from a URL", () => {
    setCurrentFilename(
        "https://example.com/art/Discovery.mandart",
    );

    assert.equal(getFileLabel(), "Discovery");
});

test("getFileLabel provides a fallback for an empty filename", () => {
    setCurrentFilename("");

    assert.equal(getFileLabel(), "MandArt");
});

// === State Updates ===

test("updateFileState applies complete file definitions", () => {
    assert.equal(updateFileState(makeFileState()), true);

    assert.deepEqual(
        getFileState().toJSON(),
        makeFileState(),
    );
});

test("updateFileState applies partial updates", () => {
    updateFileState({
        currentFilename: "Artwork.mandart",
    });

    assert.deepEqual(getFileState().toJSON(), {
        ...makeDefaultFileState(),
        currentFilename: "Artwork.mandart",
    });
});

test("file updates preserve previously supplied metadata", () => {
    updateFileState(makeFileState());

    updateFileState({
        isModified: true,
    });

    assert.deepEqual(getFileState().toJSON(), {
        ...makeFileState(),
        isModified: true,
    });
});

test("file state supports source-only updates", () => {
    assert.equal(
        updateFileState({ source: "catalog" }),
        true,
    );

    assert.equal(getFileState().source, "catalog");
});

test("file state supports loaded JSON-only updates", () => {
    const json = '{"name":"Artwork"}';

    assert.equal(
        updateFileState({ lastLoadedJson: json }),
        true,
    );

    assert.equal(getFileState().lastLoadedJson, json);
});

test("file state supports unsaved-change updates", () => {
    assert.equal(
        updateFileState({ isModified: true }),
        true,
    );

    assert.equal(getFileState().isModified, true);

    updateFileState({ isModified: false });

    assert.equal(getFileState().isModified, false);
});

test("file updates preserve the source when omitted", () => {
    updateFileState({
        source: "catalog",
    });

    updateFileState({
        currentFilename: "Artwork.mandart",
    });

    assert.equal(getFileState().source, "catalog");
});

test("file updates support clearing nullable properties", () => {
    updateFileState(makeFileState());

    updateFileState({
        source: null,
        lastLoadedJson: null,
        lastLoaded: null,
        selectedCatalogItem: null,
    });

    const state = getFileState();

    assert.equal(state.source, null);
    assert.equal(state.lastLoadedJson, null);
    assert.equal(state.lastLoaded, null);
    assert.equal(state.selectedCatalogItem, null);
});

test("file updates do not modify supplied objects", () => {
    updateFileState({
        source: "catalog",
    });

    const updates = Object.freeze({
        currentFilename: "Artwork.mandart",
    });

    assert.equal(updateFileState(updates), true);

    assert.deepEqual(updates, {
        currentFilename: "Artwork.mandart",
    });
});

test("file updates protect nested input data", () => {
    const original = makeFileState();

    updateFileState(original);

    original.lastLoaded.shapeInputs.scale = 999;
    original.catalog[0].name = "Modified";

    assert.deepEqual(
        getFileState().toJSON(),
        makeFileState(),
    );
});

test("file updates preserve previous snapshots", () => {
    updateFileState(makeFileState());

    const previous = getFileState();

    updateFileState({
        currentFilename: "Another.mandart",
    });

    assert.equal(
        previous.currentFilename,
        "Discovery.mandart",
    );
});

// === Validation ===

test("file state rejects invalid update objects", (t) => {
    t.mock.method(console, "error", () => {});

    for (const value of [
        null,
        undefined,
        42,
        true,
        "file",
        [],
    ]) {
        assert.equal(updateFileState(value), false);
    }

    assert.deepEqual(
        getFileState().toJSON(),
        makeDefaultFileState(),
    );
});

test("file state rejects unknown properties", (t) => {
    t.mock.method(console, "error", () => {});

    assert.equal(
        updateFileState({ filename: "Artwork.mandart" }),
        false,
    );
});

test("file state rejects undefined property values", (t) => {
    t.mock.method(console, "error", () => {});

    assert.equal(
        updateFileState({ source: undefined }),
        false,
    );
});

test("file state rejects invalid property types", (t) => {
    t.mock.method(console, "error", () => {});

    const invalid = [
        { currentFilename: null },
        { currentFilename: 42 },
        { source: 42 },
        { lastLoadedJson: {} },
        { lastLoaded: "metadata" },
        { lastLoaded: [] },
        { isModified: "true" },
        { catalog: {} },
        { catalog: null },
        { selectedCatalogItem: 42 },
        { selectedCatalogItem: [] },
    ];

    for (const update of invalid) {
        assert.equal(updateFileState(update), false);
    }

    assert.deepEqual(
        getFileState().toJSON(),
        makeDefaultFileState(),
    );
});

test("invalid file updates are rejected atomically", (t) => {
    t.mock.method(console, "error", () => {});

    updateFileState(makeFileState());

    const original = getFileState().toJSON();

    assert.equal(
        updateFileState({
            currentFilename: "Modified.mandart",
            isModified: "invalid",
        }),
        false,
    );

    assert.deepEqual(
        getFileState().toJSON(),
        original,
    );
});

// === Notifications ===

test("file state changes notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    updateFileState({
        currentFilename: "Artwork.mandart",
    });

    assert.equal(calls, 1);
});

test("file notifications contain updated state", (t) => {
    let received;

    t.after(subscribeToFileState((state) => {
        received = state;
    }));

    updateFileState(makeFileState());

    assert.ok(received instanceof FileState);

    assert.deepEqual(
        received.toJSON(),
        makeFileState(),
    );
});

test("unchanged file updates do not notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    assert.equal(
        updateFileState({
            currentFilename: "mandart",
        }),
        true,
    );

    assert.equal(calls, 0);
});

test("empty file updates do not notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    assert.equal(updateFileState({}), true);
    assert.equal(calls, 0);
});

test("identical nested file metadata does not notify subscribers", (t) => {
    updateFileState(makeFileState());

    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    updateFileState(makeFileState());

    assert.equal(calls, 0);
});

test("nested artwork metadata changes notify subscribers", (t) => {
    updateFileState(makeFileState());

    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    const metadata = getFileState().lastLoaded;

    metadata.shapeInputs.scale = 200;

    updateFileState({
        lastLoaded: metadata,
    });

    assert.equal(calls, 1);
});

test("invalid file updates do not notify subscribers", (t) => {
    t.mock.method(console, "error", () => {});

    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    updateFileState({
        isModified: "invalid",
    });

    assert.equal(calls, 0);
});

test("file subscribers receive independent nested snapshots", (t) => {
    let received;

    t.after(subscribeToFileState((state) => {
        state.lastLoaded.shapeInputs.scale = 999;
        state.catalog[0].name = "Modified";
    }));

    t.after(subscribeToFileState((state) => {
        received = state;
    }));

    updateFileState(makeFileState());

    assert.deepEqual(
        received.toJSON(),
        makeFileState(),
    );

    assert.deepEqual(
        getFileState().toJSON(),
        makeFileState(),
    );
});

test("shared file event payload is deeply frozen", (t) => {
    let received;

    t.after(eventBus.subscribe(
        "file-state-changed",
        (state) => {
            received = state;
        },
    ));

    updateFileState(makeFileState());

    assert.ok(Object.isFrozen(received));
    assert.ok(Object.isFrozen(received.lastLoaded));
    assert.ok(Object.isFrozen(received.lastLoaded.shapeInputs));
    assert.ok(Object.isFrozen(received.catalog));
    assert.ok(Object.isFrozen(received.catalog[0]));
    assert.ok(Object.isFrozen(received.selectedCatalogItem));
});

test("file state subscriptions can be removed", (t) => {
    let calls = 0;

    const unsubscribe = subscribeToFileState(
        () => calls++,
    );

    t.after(unsubscribe);

    setCurrentFilename("First.mandart");

    unsubscribe();

    setCurrentFilename("Second.mandart");

    assert.equal(calls, 1);
});

test("file subscriptions reject invalid callbacks", () => {
    assert.throws(
        () => subscribeToFileState(null),
        TypeError,
    );
});

test("file updates do not emit unrelated state events", (t) => {
    const events = [];

    for (const name of [
        "shape-state-changed",
        "color-state-changed",
        "file-json-fetched",
        "file-clean",
        "force-render-canvas",
    ]) {
        t.after(eventBus.subscribe(
            name,
            () => events.push(name),
        ));
    }

    updateFileState(makeFileState());

    assert.deepEqual(events, []);
});

// === Reset ===

test("resetFileState restores all model defaults", () => {
    updateFileState(makeFileState());

    resetFileState();

    assert.deepEqual(
        getFileState().toJSON(),
        makeDefaultFileState(),
    );
});

test("resetFileState notifies subscribers when state changes", (t) => {
    updateFileState(makeFileState());

    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    resetFileState();

    assert.equal(calls, 1);
});

test("resetting default file state does not notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToFileState(() => calls++));

    resetFileState();

    assert.equal(calls, 0);
});

test("file state can be updated after a reset", () => {
    updateFileState(makeFileState());

    resetFileState();

    setCurrentFilename("NewArtwork.mandart");

    assert.deepEqual(getFileState().toJSON(), {
        ...makeDefaultFileState(),
        currentFilename: "NewArtwork.mandart",
    });
});

// === File Selection ===

test("file selection events update the current filename", () => {
    eventBus.emit("file-selected", {
        file: {
            name: "Selected.mandart",
        },
    });

    assert.equal(
        getCurrentFilename(),
        "Selected.mandart",
    );
});

test("invalid file selection events preserve file state", (t) => {
    t.mock.method(console, "error", () => {});

    eventBus.emit("file-selected", {});
    eventBus.emit("file-selected", {
        file: {},
    });

    assert.deepEqual(
        getFileState().toJSON(),
        makeDefaultFileState(),
    );
});
