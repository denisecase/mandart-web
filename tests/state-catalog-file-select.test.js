// ============================================================
// tests/state-catalog-file-select.test.js
// ============================================================
// WHAT: Verify MandArt catalog selection state.
//
// WHY: Catalog selection identifies the artwork selected for
//      exploration without duplicating file metadata.
//
// REQ: Preserve selected artwork URLs.
// REQ: Represent no selection using null.
// REQ: Reject invalid selection values.
// REQ: Notify subscribers only when selection changes.
// REQ: Synchronize selection with file state.
// REQ: Prevent duplicate initialization listeners.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import CatalogSelection from "../models/CatalogSelection.js";
import { eventBus } from "../utils/event-bus.js";

import {
    getCatalogSelection,
    setCatalogSelection,
    resetCatalogSelection,
    subscribeToCatalogSelection,
    initCatalogSelection,
} from "../state/state-catalog-file-select.js";

import {
    getFileState,
    updateFileState,
    resetFileState,
    subscribeToFileState,
} from "../state/state-file.js";

// === Test Fixtures ===

const FIRST_URL =
    "https://example.com/art/First.mandart";

const SECOND_URL =
    "https://example.com/art/Second.mandart";

// WHY: The modules maintain shared state.
// REQ: Each test begins with a known baseline.
beforeEach(() => {
    resetFileState();
    resetCatalogSelection();
});

// === CatalogSelection Model ===

test("CatalogSelection provides expected defaults", () => {
    const selection = new CatalogSelection();

    assert.equal(selection.selectedFile, null);
    assert.equal(selection.getSelectedFile(), null);
});

test("CatalogSelection preserves supplied URLs", () => {
    const selection = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    assert.equal(
        selection.getSelectedFile(),
        FIRST_URL,
    );
});

test("CatalogSelection preserves encoded URLs", () => {
    const url =
        "https://example.com/My%20Art.mandart";

    const selection = new CatalogSelection({
        selectedFile: url,
    });

    assert.equal(selection.getSelectedFile(), url);
});

test("CatalogSelection supports replacement", () => {
    const selection = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    selection.setSelectedFile(SECOND_URL);

    assert.equal(
        selection.getSelectedFile(),
        SECOND_URL,
    );
});

test("CatalogSelection supports resetting", () => {
    const selection = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    selection.resetSelection();

    assert.equal(selection.getSelectedFile(), null);
});

test("CatalogSelection instances are independent", () => {
    const first = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    const second = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    first.setSelectedFile(SECOND_URL);

    assert.equal(
        second.getSelectedFile(),
        FIRST_URL,
    );
});

test("CatalogSelection toJSON returns expected properties", () => {
    const selection = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    assert.deepEqual(selection.toJSON(), {
        selectedFile: FIRST_URL,
    });
});

test("CatalogSelection toJSON returns an independent object", () => {
    const selection = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    const json = selection.toJSON();

    json.selectedFile = SECOND_URL;

    assert.equal(
        selection.getSelectedFile(),
        FIRST_URL,
    );
});

test("CatalogSelection supports JSON round-trip serialization", () => {
    const original = new CatalogSelection({
        selectedFile: FIRST_URL,
    });

    const restored = new CatalogSelection(
        JSON.parse(JSON.stringify(original)),
    );

    assert.deepEqual(
        restored.toJSON(),
        original.toJSON(),
    );
});

// === Selection State ===

test("catalog selection is initially empty", () => {
    assert.equal(getCatalogSelection(), null);
});

test("setCatalogSelection selects an artwork", () => {
    assert.equal(
        setCatalogSelection(FIRST_URL),
        true,
    );

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("setCatalogSelection replaces existing selection", () => {
    setCatalogSelection(FIRST_URL);
    setCatalogSelection(SECOND_URL);

    assert.equal(
        getCatalogSelection(),
        SECOND_URL,
    );
});

test("setCatalogSelection preserves encoded URLs", () => {
    const url =
        "https://example.com/My%20Art.mandart";

    setCatalogSelection(url);

    assert.equal(getCatalogSelection(), url);
});

test("setCatalogSelection preserves relative artwork paths", () => {
    const path = "assets/art/Discovery.mandart";

    assert.equal(setCatalogSelection(path), true);
    assert.equal(getCatalogSelection(), path);
});

test("setCatalogSelection accepts null", () => {
    setCatalogSelection(FIRST_URL);

    assert.equal(setCatalogSelection(null), true);
    assert.equal(getCatalogSelection(), null);
});

test("resetCatalogSelection clears selection", () => {
    setCatalogSelection(FIRST_URL);

    resetCatalogSelection();

    assert.equal(getCatalogSelection(), null);
});

test("selection can be changed after resetting", () => {
    setCatalogSelection(FIRST_URL);

    resetCatalogSelection();

    setCatalogSelection(SECOND_URL);

    assert.equal(
        getCatalogSelection(),
        SECOND_URL,
    );
});

// === Validation ===

test("catalog selection rejects invalid values", (t) => {
    t.mock.method(console, "error", () => {});

    const invalid = [
        undefined,
        42,
        true,
        false,
        {},
        [],
        "",
        "   ",
    ];

    for (const value of invalid) {
        assert.equal(
            setCatalogSelection(value),
            false,
        );
    }

    assert.equal(getCatalogSelection(), null);
});

test("invalid selection preserves previous selection", (t) => {
    t.mock.method(console, "error", () => {});

    setCatalogSelection(FIRST_URL);

    assert.equal(
        setCatalogSelection(42),
        false,
    );

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

// === Notifications ===

test("selection changes notify subscribers", (t) => {
    let calls = 0;

    t.after(
        subscribeToCatalogSelection(
            () => calls++,
        ),
    );

    setCatalogSelection(FIRST_URL);

    assert.equal(calls, 1);
});

test("selection notifications contain the selected URL", (t) => {
    let received;

    t.after(
        subscribeToCatalogSelection((url) => {
            received = url;
        }),
    );

    setCatalogSelection(FIRST_URL);

    assert.equal(received, FIRST_URL);
});

test("selection replacement notifies subscribers", (t) => {
    setCatalogSelection(FIRST_URL);

    const received = [];

    t.after(
        subscribeToCatalogSelection((url) => {
            received.push(url);
        }),
    );

    setCatalogSelection(SECOND_URL);

    assert.deepEqual(received, [SECOND_URL]);
});

test("unchanged selection does not notify subscribers", (t) => {
    setCatalogSelection(FIRST_URL);

    let calls = 0;

    t.after(
        subscribeToCatalogSelection(
            () => calls++,
        ),
    );

    assert.equal(
        setCatalogSelection(FIRST_URL),
        true,
    );

    assert.equal(calls, 0);
});

test("invalid selection does not notify subscribers", (t) => {
    t.mock.method(console, "error", () => {});

    let calls = 0;

    t.after(
        subscribeToCatalogSelection(
            () => calls++,
        ),
    );

    setCatalogSelection(42);

    assert.equal(calls, 0);
});

test("resetting selection notifies subscribers with null", (t) => {
    setCatalogSelection(FIRST_URL);

    const received = [];

    t.after(
        subscribeToCatalogSelection((url) => {
            received.push(url);
        }),
    );

    resetCatalogSelection();

    assert.deepEqual(received, [null]);
});

test("resetting empty selection does not notify subscribers", (t) => {
    let calls = 0;

    t.after(
        subscribeToCatalogSelection(
            () => calls++,
        ),
    );

    resetCatalogSelection();

    assert.equal(calls, 0);
});

test("selection supports multiple subscribers", (t) => {
    let first;
    let second;

    t.after(
        subscribeToCatalogSelection((url) => {
            first = url;
        }),
    );

    t.after(
        subscribeToCatalogSelection((url) => {
            second = url;
        }),
    );

    setCatalogSelection(FIRST_URL);

    assert.equal(first, FIRST_URL);
    assert.equal(second, FIRST_URL);
});

test("selection subscriptions can be removed", (t) => {
    let calls = 0;

    const unsubscribe =
        subscribeToCatalogSelection(
            () => calls++,
        );

    t.after(unsubscribe);

    setCatalogSelection(FIRST_URL);

    unsubscribe();

    setCatalogSelection(SECOND_URL);

    assert.equal(calls, 1);
});

test("selection subscriptions reject invalid callbacks", () => {
    assert.throws(
        () => subscribeToCatalogSelection(null),
        TypeError,
    );
});

test("selection emits its own state event", (t) => {
    let received;

    t.after(
        eventBus.subscribe(
            "catalog-selection-changed",
            (url) => {
                received = url;
            },
        ),
    );

    setCatalogSelection(FIRST_URL);

    assert.equal(received, FIRST_URL);
});

test("selection changes do not emit unrelated events", (t) => {
    const events = [];

    for (const name of [
        "file-state-changed",
        "shape-state-changed",
        "color-state-changed",
        "file-json-fetched",
        "file-clean",
        "force-render-canvas",
    ]) {
        t.after(
            eventBus.subscribe(
                name,
                () => events.push(name),
            ),
        );
    }

    setCatalogSelection(FIRST_URL);

    assert.deepEqual(events, []);
});

test("direct selection does not modify file state", () => {
    const original = getFileState().toJSON();

    setCatalogSelection(FIRST_URL);

    assert.deepEqual(
        getFileState().toJSON(),
        original,
    );
});

// === File State Synchronization ===

// WHY: Verify synchronization when a catalog file was loaded
//      before initialization.
//
// REQ: Use the original module instance to avoid registering
//      additional permanent subscriptions on the shared event bus.
test("initialization synchronizes existing catalog file state", () => {
    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    assert.equal(getCatalogSelection(), null);

    initCatalogSelection();

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("catalog selection initialization works without a browser", () => {
    assert.doesNotThrow(
        () => initCatalogSelection(),
    );
});

test("catalog file updates synchronize selection", () => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("catalog file replacement synchronizes selection", () => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    updateFileState({
        currentFilename: SECOND_URL,
        source: "catalog",
    });

    assert.equal(
        getCatalogSelection(),
        SECOND_URL,
    );
});

test("loading a local file clears catalog selection", () => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    updateFileState({
        currentFilename: "Local.mandart",
        source: "local",
    });

    assert.equal(getCatalogSelection(), null);
});

test("loading a URL file clears catalog selection", () => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    updateFileState({
        currentFilename: SECOND_URL,
        source: "url",
    });

    assert.equal(getCatalogSelection(), null);
});

test("resetting file state clears catalog selection", () => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    resetFileState();

    assert.equal(getCatalogSelection(), null);
});

test("unrelated file metadata changes do not notify selection subscribers", (t) => {
    initCatalogSelection();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    let calls = 0;

    t.after(
        subscribeToCatalogSelection(
            () => calls++,
        ),
    );

    updateFileState({
        isModified: true,
    });

    assert.equal(calls, 0);

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("catalog file changes notify selection subscribers once", (t) => {
    initCatalogSelection();

    const received = [];

    t.after(
        subscribeToCatalogSelection((url) => {
            received.push(url);
        }),
    );

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    assert.deepEqual(received, [FIRST_URL]);
});

test("repeated initialization does not duplicate selection notifications", (t) => {
    initCatalogSelection();
    initCatalogSelection();
    initCatalogSelection();

    const received = [];

    t.after(
        subscribeToCatalogSelection((url) => {
            received.push(url);
        }),
    );

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    assert.deepEqual(received, [FIRST_URL]);
});
