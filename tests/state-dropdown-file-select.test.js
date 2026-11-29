// ============================================================
// tests/state-dropdown-file-select.test.js
// ============================================================
// WHAT: Verify MandArt catalog selection and dropdown state.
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
// REQ: Preserve browser dropdown functionality.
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
    resetDropdownSelection,
    subscribeToDropdownSelection,
    getDropdownLabel,
    initDropdownFileSelect,
} from "../state/state-dropdown-file-select.js";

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
    resetDropdownSelection();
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

test("resetDropdownSelection clears selection", () => {
    setCatalogSelection(FIRST_URL);

    resetDropdownSelection();

    assert.equal(getCatalogSelection(), null);
});

test("selection can be changed after resetting", () => {
    setCatalogSelection(FIRST_URL);

    resetDropdownSelection();

    setCatalogSelection(SECOND_URL);

    assert.equal(
        getCatalogSelection(),
        SECOND_URL,
    );
});

// === Dropdown Labels ===

test("getDropdownLabel provides a placeholder without selection", () => {
    assert.equal(
        getDropdownLabel(),
        "(Select File)",
    );
});

test("getDropdownLabel extracts the selected artwork name", () => {
    setCatalogSelection(FIRST_URL);

    assert.equal(getDropdownLabel(), "First");
});

test("getDropdownLabel supports relative paths", () => {
    setCatalogSelection(
        "assets/art/Discovery.mandart",
    );

    assert.equal(
        getDropdownLabel(),
        "Discovery",
    );
});

test("getDropdownLabel updates when selection changes", () => {
    setCatalogSelection(FIRST_URL);

    assert.equal(getDropdownLabel(), "First");

    setCatalogSelection(SECOND_URL);

    assert.equal(getDropdownLabel(), "Second");
});

test("getDropdownLabel restores placeholder after reset", () => {
    setCatalogSelection(FIRST_URL);

    resetDropdownSelection();

    assert.equal(
        getDropdownLabel(),
        "(Select File)",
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
        subscribeToDropdownSelection(
            () => calls++,
        ),
    );

    setCatalogSelection(FIRST_URL);

    assert.equal(calls, 1);
});

test("selection notifications contain the selected URL", (t) => {
    let received;

    t.after(
        subscribeToDropdownSelection((url) => {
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
        subscribeToDropdownSelection((url) => {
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
        subscribeToDropdownSelection(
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
        subscribeToDropdownSelection(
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
        subscribeToDropdownSelection((url) => {
            received.push(url);
        }),
    );

    resetDropdownSelection();

    assert.deepEqual(received, [null]);
});

test("resetting empty selection does not notify subscribers", (t) => {
    let calls = 0;

    t.after(
        subscribeToDropdownSelection(
            () => calls++,
        ),
    );

    resetDropdownSelection();

    assert.equal(calls, 0);
});

test("selection supports multiple subscribers", (t) => {
    let first;
    let second;

    t.after(
        subscribeToDropdownSelection((url) => {
            first = url;
        }),
    );

    t.after(
        subscribeToDropdownSelection((url) => {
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
        subscribeToDropdownSelection(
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
        () => subscribeToDropdownSelection(null),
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

    initDropdownFileSelect();

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("dropdown initialization works without a browser", () => {
    assert.doesNotThrow(
        () => initDropdownFileSelect(),
    );
});

test("catalog file updates synchronize selection", () => {
    initDropdownFileSelect();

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
    initDropdownFileSelect();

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
    initDropdownFileSelect();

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
    initDropdownFileSelect();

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
    initDropdownFileSelect();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    resetFileState();

    assert.equal(getCatalogSelection(), null);
});

test("unrelated file metadata changes do not notify selection subscribers", (t) => {
    initDropdownFileSelect();

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    let calls = 0;

    t.after(
        subscribeToDropdownSelection(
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
    initDropdownFileSelect();

    const received = [];

    t.after(
        subscribeToDropdownSelection((url) => {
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
    initDropdownFileSelect();
    initDropdownFileSelect();
    initDropdownFileSelect();

    const received = [];

    t.after(
        subscribeToDropdownSelection((url) => {
            received.push(url);
        }),
    );

    updateFileState({
        currentFilename: FIRST_URL,
        source: "catalog",
    });

    assert.deepEqual(received, [FIRST_URL]);
});

// === Browser Dropdown Integration ===

// WHY: Test the dropdown event contract without adding
//      a DOM library or browser automation dependency.
function makeDropdown() {
    const listeners = [];

    return {
        value: "",
        listeners,

        addEventListener(name, callback) {
            if (name === "change") {
                listeners.push(callback);
            }
        },

        change(value) {
            this.value = value;

            for (const callback of listeners) {
                callback();
            }
        },
    };
}

function installMockDocument(t, dropdown) {
    const original = Object.getOwnPropertyDescriptor(
        globalThis,
        "document",
    );

    Object.defineProperty(globalThis, "document", {
        configurable: true,
        writable: true,
        value: {
            getElementById(id) {
                return id === "fileSelect"
                    ? dropdown
                    : null;
            },
        },
    });

    t.after(() => {
        // REQ: Do not leave browser globals in shared test state.
        if (original) {
            Object.defineProperty(
                globalThis,
                "document",
                original,
            );
        } else {
            delete globalThis.document;
        }
    });
}

test("dropdown initialization tolerates a missing dropdown element", (t) => {
    installMockDocument(t, null);

    assert.doesNotThrow(
        () => initDropdownFileSelect(),
    );
});

test("dropdown initialization registers a change listener", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();

    assert.equal(dropdown.listeners.length, 1);
});

test("repeated dropdown initialization does not duplicate DOM listeners", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();
    initDropdownFileSelect();
    initDropdownFileSelect();

    assert.equal(dropdown.listeners.length, 1);
});

test("dropdown changes update file state and catalog selection", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();

    dropdown.change(FIRST_URL);

    const state = getFileState();

    assert.equal(state.currentFilename, FIRST_URL);
    assert.equal(state.source, "catalog");
    assert.equal(state.lastLoadedJson, null);
    assert.equal(getCatalogSelection(), FIRST_URL);
});

test("dropdown changes produce one file state notification", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();

    let calls = 0;

    t.after(
        subscribeToFileState(() => calls++),
    );

    dropdown.change(FIRST_URL);

    assert.equal(calls, 1);
});

test("dropdown changes produce one selection notification", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();

    let calls = 0;

    t.after(
        subscribeToDropdownSelection(
            () => calls++,
        ),
    );

    dropdown.change(FIRST_URL);

    assert.equal(calls, 1);
});

test("empty dropdown changes preserve current file state", (t) => {
    const dropdown = makeDropdown();

    installMockDocument(t, dropdown);

    initDropdownFileSelect();

    dropdown.change(FIRST_URL);

    const original = getFileState().toJSON();

    dropdown.change("");

    assert.deepEqual(
        getFileState().toJSON(),
        original,
    );

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});
