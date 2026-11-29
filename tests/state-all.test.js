// ============================================================
// tests/state-all.test.js
// ============================================================
// WHAT: Verify centralized MandArt application state management.
//
// WHY: Coordinated state updates must preserve mathematical
//      geometry, artistic colors, file identity, and selection
//      while avoiding unnecessary application-wide notifications.
//
// REQ: Preserve independent application state snapshots.
// REQ: Delegate updates to the appropriate state modules.
// REQ: Batch application-wide state notifications.
// REQ: Preserve static catalog entries during resets.
// REQ: Support explicit catalog selection clearing.
// REQ: Preserve the shared event bus.
// REQ: Support initialization without browser dependencies.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import ColorInputs from "../models/ColorInputs.js";
import ShapeInputs from "../models/ShapeInputs.js";
import FileState from "../models/FileState.js";
import Catalog from "../models/Catalog.js";

import {
    eventBus,
    initState,
    getState,
    updateState,
    resetState,
    subscribeToStateChanges,
} from "../state/state-all.js";

import {
    eventBus as sharedEventBus,
} from "../utils/event-bus.js";

import {
    getColorState,
    updateColorState,
} from "../state/state-color-inputs.js";

import {
    getShapeState,
    updateShapeState,
} from "../state/state-shape-inputs.js";

import {
    getFileState,
    updateFileState,
} from "../state/state-file.js";

import {
    getCatalogState,
    setCatalogState,
} from "../state/state-catalog.js";

import {
    getCatalogSelection,
    setCatalogSelection,
} from "../state/state-dropdown-file-select.js";

// === Test Fixtures ===

const FIRST_URL =
    "https://example.com/art/First.mandart";

const SECOND_URL =
    "https://example.com/art/Second.mandart";

function makeCatalog() {
    return [
        {
            name: "First Discovery",
            mandart_url: FIRST_URL,
            png_path: "images/First.png",
        },
        {
            name: "Second Discovery",
            mandart_url: SECOND_URL,
            png_path: "images/Second.png",
        },
    ];
}

function makeColorUpdate() {
    return {
        n_blocks: 20,
        spacing_color_far: 2.5,
        spacing_color_near: 0.75,
        y_y_input: 0.25,
        mand_color: [12, 34, 56],
        hues: [
            [1, 255, 0, 0],
            [2, 0, 255, 0],
            [3, 0, 0, 255],
        ],
    };
}

function makeShapeUpdate() {
    return {
        image_width: 800,
        image_height: 600,
        scale: 100,
    };
}

function makeFileUpdate() {
    return {
        currentFilename: FIRST_URL,
        source: "catalog",
        lastLoadedJson: '{"name":"First Discovery"}',
        lastLoaded: {
            name: "First Discovery",
            shapeInputs: makeShapeUpdate(),
        },
        isModified: false,
    };
}

function makeApplicationUpdate() {
    return {
        color: makeColorUpdate(),
        shape: makeShapeUpdate(),
        file: makeFileUpdate(),
        catalogSelection: FIRST_URL,
    };
}

// WHY: The catalog is intentionally loaded only once.
//      Preserve it throughout the test suite.
setCatalogState(makeCatalog());

// WHY: Initialize file and selection synchronization
//      once before testing coordinated state changes.
initState();

// WHY: Mutable state modules maintain shared state.
// REQ: Each test begins with known mutable defaults.
beforeEach(() => {
    resetState();
});

// === Initialization ===

test("state-all exports the shared event bus", () => {
    assert.equal(eventBus, sharedEventBus);
});

test("initState works without a browser", () => {
    assert.doesNotThrow(() => initState());
});

test("repeated initialization does not duplicate selection events", (t) => {
    initState();
    initState();
    initState();

    const received = [];

    t.after(eventBus.subscribe(
        "catalog-selection-changed",
        (selection) => {
            received.push(selection);
        },
    ));

    updateFileState(makeFileUpdate());

    assert.deepEqual(received, [FIRST_URL]);
});

// === State Access ===

test("getState exposes all application state domains", () => {
    const state = getState();

    assert.deepEqual(
        Object.keys(state).sort(),
        [
            "color",
            "shape",
            "file",
            "catalogSelection",
            "catalog",
            "dropdownFileSelection",
        ].sort(),
    );
});

test("getState returns the expected model instances", () => {
    const state = getState();

    assert.ok(state.color instanceof ColorInputs);
    assert.ok(state.shape instanceof ShapeInputs);
    assert.ok(state.file instanceof FileState);

    assert.ok(
        state.catalog.every(
            (item) => item instanceof Catalog,
        ),
    );
});

test("getState returns mutable domain defaults", () => {
    const state = getState();

    assert.deepEqual(
        state.color.toJSON(),
        new ColorInputs().toJSON(),
    );

    assert.deepEqual(
        state.shape.toJSON(),
        new ShapeInputs().toJSON(),
    );

    assert.deepEqual(
        state.file.toJSON(),
        new FileState().toJSON(),
    );

    assert.equal(state.catalogSelection, null);
    assert.equal(state.dropdownFileSelection, null);
});

test("getState preserves the static discovery catalog", () => {
    const state = getState();

    assert.deepEqual(
        state.catalog.map((item) => item.toJSON()),
        makeCatalog(),
    );
});

test("getState reflects current individual domain states", () => {
    updateState(makeApplicationUpdate());

    const state = getState();

    assert.deepEqual(state.color, getColorState());
    assert.deepEqual(state.shape, getShapeState());
    assert.deepEqual(state.file, getFileState());
    assert.deepEqual(state.catalog, getCatalogState());

    assert.equal(
        state.catalogSelection,
        getCatalogSelection(),
    );
});

test("dropdownFileSelection reflects catalog selection", () => {
    setCatalogSelection(FIRST_URL);

    const state = getState();

    assert.equal(state.catalogSelection, FIRST_URL);
    assert.equal(state.dropdownFileSelection, FIRST_URL);
});

test("getState returns independent snapshots", () => {
    const first = getState();
    const second = getState();

    assert.notEqual(first, second);
    assert.notEqual(first.color, second.color);
    assert.notEqual(first.shape, second.shape);
    assert.notEqual(first.file, second.file);
    assert.notEqual(first.catalog, second.catalog);

    assert.deepEqual(first, second);
});

test("application snapshots protect nested color state", () => {
    updateState(makeApplicationUpdate());

    const snapshot = getState();

    snapshot.color.mand_color[0] = 255;
    snapshot.color.hues[0][1] = 100;
    snapshot.color.colors[0][0] = 100;

    assert.deepEqual(
        getState().color.toJSON(),
        new ColorInputs(makeColorUpdate()).toJSON(),
    );
});

test("application snapshots protect shape state", () => {
    updateState(makeApplicationUpdate());

    const snapshot = getState();

    snapshot.shape.scale = 999;

    assert.equal(getState().shape.scale, 100);
});

test("application snapshots protect nested file metadata", () => {
    updateState(makeApplicationUpdate());

    const snapshot = getState();

    snapshot.file.lastLoaded.shapeInputs.scale = 999;
    snapshot.file.currentFilename = "Modified.mandart";

    assert.equal(
        getState().file.lastLoaded.shapeInputs.scale,
        100,
    );

    assert.equal(
        getState().file.currentFilename,
        FIRST_URL,
    );
});

test("application snapshots protect catalog entries", () => {
    const snapshot = getState();

    snapshot.catalog[0].name = "Modified";
    snapshot.catalog.pop();

    assert.deepEqual(
        getState().catalog.map((item) => item.toJSON()),
        makeCatalog(),
    );
});

test("application snapshots protect catalog selection", () => {
    setCatalogSelection(FIRST_URL);

    const snapshot = getState();

    snapshot.catalogSelection = SECOND_URL;
    snapshot.dropdownFileSelection = SECOND_URL;

    assert.equal(
        getCatalogSelection(),
        FIRST_URL,
    );
});

test("previous application snapshots survive subsequent updates", () => {
    updateState(makeApplicationUpdate());

    const previous = getState();

    updateState({
        shape: {
            scale: 200,
        },
        color: {
            n_blocks: 30,
        },
    });

    assert.equal(previous.shape.scale, 100);
    assert.equal(previous.color.n_blocks, 20);

    assert.equal(getState().shape.scale, 200);
    assert.equal(getState().color.n_blocks, 30);
});

// === Coordinated Updates ===

test("updateState applies complete application updates", () => {
    assert.equal(
        updateState(makeApplicationUpdate()),
        true,
    );

    const state = getState();

    assert.deepEqual(
        state.color.toJSON(),
        new ColorInputs(makeColorUpdate()).toJSON(),
    );

    assert.deepEqual(
        state.shape.toJSON(),
        new ShapeInputs(makeShapeUpdate()).toJSON(),
    );

    assert.deepEqual(
        state.file.toJSON(),
        new FileState(makeFileUpdate()).toJSON(),
    );

    assert.equal(state.catalogSelection, FIRST_URL);
});

test("updateState supports color-only updates", () => {
    assert.equal(
        updateState({
            color: {
                n_blocks: 30,
            },
        }),
        true,
    );

    assert.equal(getColorState().n_blocks, 30);
});

test("updateState supports shape-only updates", () => {
    assert.equal(
        updateState({
            shape: {
                scale: 250,
            },
        }),
        true,
    );

    assert.equal(getShapeState().scale, 250);
});

test("updateState supports file-only updates", () => {
    assert.equal(
        updateState({
            file: {
                currentFilename: "Artwork.mandart",
                source: "local",
            },
        }),
        true,
    );

    assert.equal(
        getFileState().currentFilename,
        "Artwork.mandart",
    );

    assert.equal(getFileState().source, "local");
});

test("updateState supports selection-only updates", () => {
    assert.equal(
        updateState({
            catalogSelection: FIRST_URL,
        }),
        true,
    );

    assert.equal(getCatalogSelection(), FIRST_URL);
});

test("updateState supports explicit selection clearing", () => {
    updateState({
        catalogSelection: FIRST_URL,
    });

    assert.equal(
        updateState({
            catalogSelection: null,
        }),
        true,
    );

    assert.equal(getCatalogSelection(), null);
});

test("color updates preserve mathematical geometry", () => {
    updateState(makeApplicationUpdate());

    const originalShape = getShapeState();

    updateState({
        color: {
            n_blocks: 40,
            mand_color: [100, 120, 140],
        },
    });

    assert.deepEqual(
        getShapeState(),
        originalShape,
    );
});

test("shape updates preserve artistic color state", () => {
    updateState(makeApplicationUpdate());

    const originalColor = getColorState();

    updateState({
        shape: {
            scale: 200,
        },
    });

    assert.deepEqual(
        getColorState(),
        originalColor,
    );
});

test("partial application updates preserve unrelated domains", () => {
    updateState(makeApplicationUpdate());

    const original = getState();

    updateState({
        color: {
            n_blocks: 40,
        },
    });

    const updated = getState();

    assert.equal(updated.color.n_blocks, 40);

    assert.deepEqual(updated.shape, original.shape);
    assert.deepEqual(updated.file, original.file);
    assert.deepEqual(updated.catalog, original.catalog);

    assert.equal(
        updated.catalogSelection,
        original.catalogSelection,
    );
});

test("application updates preserve caller-supplied data", () => {
    const updates = makeApplicationUpdate();
    const original = structuredClone(updates);

    assert.equal(updateState(updates), true);

    assert.deepEqual(updates, original);
});

test("application updates protect nested input references", () => {
    const updates = makeApplicationUpdate();

    updateState(updates);

    updates.color.hues[0][1] = 100;
    updates.shape.scale = 999;
    updates.file.lastLoaded.shapeInputs.scale = 999;

    assert.equal(getColorState().hues[0][1], 255);
    assert.equal(getShapeState().scale, 100);

    assert.equal(
        getFileState().lastLoaded.shapeInputs.scale,
        100,
    );
});

test("catalog file updates synchronize selection", () => {
    updateState({
        file: makeFileUpdate(),
    });

    assert.equal(getCatalogSelection(), FIRST_URL);
    assert.equal(getState().dropdownFileSelection, FIRST_URL);
});

test("local file updates clear catalog selection", () => {
    updateState(makeApplicationUpdate());

    updateState({
        file: {
            currentFilename: "Local.mandart",
            source: "local",
        },
    });

    assert.equal(getCatalogSelection(), null);
});

test("explicit catalog selection is applied after file updates", () => {
    updateState({
        file: makeFileUpdate(),
        catalogSelection: SECOND_URL,
    });

    assert.equal(getFileState().currentFilename, FIRST_URL);
    assert.equal(getCatalogSelection(), SECOND_URL);
});

// === Validation ===

test("updateState rejects invalid update objects", (t) => {
    t.mock.method(console, "error", () => {});

    const original = getState();

    for (const value of [
        null,
        undefined,
        42,
        true,
        "state",
        [],
    ]) {
        assert.equal(updateState(value), false);
    }

    assert.deepEqual(getState(), original);
});

test("updateState rejects unknown state domains", (t) => {
    t.mock.method(console, "error", () => {});

    assert.equal(
        updateState({
            unknownDomain: {},
        }),
        false,
    );
});

test("unknown domains prevent all requested updates", (t) => {
    t.mock.method(console, "error", () => {});

    const original = getState();

    assert.equal(
        updateState({
            shape: {
                scale: 200,
            },
            unknownDomain: {},
        }),
        false,
    );

    assert.deepEqual(getState(), original);
});

test("updateState cannot replace the static catalog", (t) => {
    t.mock.method(console, "error", () => {});

    assert.equal(
        updateState({
            catalog: [],
        }),
        false,
    );

    assert.deepEqual(
        getCatalogState().map((item) => item.toJSON()),
        makeCatalog(),
    );
});

test("updateState rejects invalid color updates", (t) => {
    t.mock.method(console, "error", () => {});

    const original = getColorState();

    assert.equal(
        updateState({
            color: {
                n_blocks: 0,
            },
        }),
        false,
    );

    assert.deepEqual(getColorState(), original);
});

test("updateState rejects invalid shape updates", (t) => {
    t.mock.method(console, "error", () => {});

    const original = getShapeState();

    assert.equal(
        updateState({
            shape: {
                scale: 0,
            },
        }),
        false,
    );

    assert.deepEqual(getShapeState(), original);
});

test("updateState rejects invalid file updates", (t) => {
    t.mock.method(console, "error", () => {});

    const original = getFileState();

    assert.equal(
        updateState({
            file: {
                isModified: "invalid",
            },
        }),
        false,
    );

    assert.deepEqual(getFileState(), original);
});

test("updateState rejects invalid selection updates", (t) => {
    t.mock.method(console, "error", () => {});

    assert.equal(
        updateState({
            catalogSelection: 42,
        }),
        false,
    );

    assert.equal(getCatalogSelection(), null);
});

test("updateState rejects explicitly undefined domain values", (t) => {
    t.mock.method(console, "error", () => {});

    for (const key of [
        "color",
        "shape",
        "file",
        "catalogSelection",
    ]) {
        assert.equal(
            updateState({
                [key]: undefined,
            }),
            false,
        );
    }
});

test("valid domains can succeed when another domain rejects an update", (t) => {
    t.mock.method(console, "error", () => {});

    const originalColor = getColorState();

    // OBS: Coordinated updates are not cross-domain transactions.
    //      Each individual domain retains atomic validation.
    assert.equal(
        updateState({
            color: {
                n_blocks: 0,
            },
            shape: {
                scale: 200,
            },
        }),
        false,
    );

    assert.deepEqual(
        getColorState(),
        originalColor,
    );

    assert.equal(getShapeState().scale, 200);
});

test("empty application updates succeed without changes", () => {
    const original = getState();

    assert.equal(updateState({}), true);

    assert.deepEqual(getState(), original);
});

// === Application-Wide Notifications ===

test("application subscribers receive direct color state changes", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateColorState({
        n_blocks: 20,
    });

    assert.equal(calls, 1);
});

test("application subscribers receive direct shape state changes", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateShapeState({
        scale: 200,
    });

    assert.equal(calls, 1);
});

test("application subscribers receive direct file metadata changes", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateFileState({
        isModified: true,
    });

    assert.equal(calls, 1);
});

test("application subscribers receive direct selection changes", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    setCatalogSelection(FIRST_URL);

    assert.equal(calls, 1);
});

test("coordinated application updates notify subscribers once", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateState(makeApplicationUpdate());

    assert.equal(calls, 1);
});

test("coordinated notifications contain the resulting application state", (t) => {
    let received;

    t.after(subscribeToStateChanges((state) => {
        received = state;
    }));

    updateState(makeApplicationUpdate());

    assert.deepEqual(received, getState());

    assert.equal(received.shape.scale, 100);
    assert.equal(received.color.n_blocks, 20);
    assert.equal(received.file.currentFilename, FIRST_URL);
    assert.equal(received.catalogSelection, FIRST_URL);
});

test("coordinated notifications do not expose intermediate snapshots", (t) => {
    const received = [];

    t.after(subscribeToStateChanges((state) => {
        received.push({
            scale: state.shape.scale,
            n_blocks: state.color.n_blocks,
            filename: state.file.currentFilename,
            selection: state.catalogSelection,
        });
    }));

    updateState(makeApplicationUpdate());

    assert.deepEqual(received, [
        {
            scale: 100,
            n_blocks: 20,
            filename: FIRST_URL,
            selection: FIRST_URL,
        },
    ]);
});

test("unchanged coordinated updates do not notify subscribers", (t) => {
    updateState(makeApplicationUpdate());

    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    assert.equal(
        updateState(makeApplicationUpdate()),
        true,
    );

    assert.equal(calls, 0);
});

test("empty application updates do not notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateState({});

    assert.equal(calls, 0);
});

test("rejected application updates do not notify subscribers", (t) => {
    t.mock.method(console, "error", () => {});

    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    updateState({
        shape: {
            scale: 0,
        },
    });

    assert.equal(calls, 0);
});

test("partial success produces one resulting state notification", (t) => {
    t.mock.method(console, "error", () => {});

    const received = [];

    t.after(subscribeToStateChanges((state) => {
        received.push(state);
    }));

    assert.equal(
        updateState({
            color: {
                n_blocks: 0,
            },
            shape: {
                scale: 200,
            },
        }),
        false,
    );

    assert.equal(received.length, 1);
    assert.deepEqual(received[0], getState());
    assert.equal(received[0].shape.scale, 200);
});

test("application subscribers receive independent snapshots", (t) => {
    let received;

    t.after(subscribeToStateChanges((state) => {
        state.shape.scale = 999;
        state.color.hues[0][1] = 100;
        state.file.lastLoaded.shapeInputs.scale = 999;
        state.catalog[0].name = "Modified";
        state.catalogSelection = SECOND_URL;
    }));

    t.after(subscribeToStateChanges((state) => {
        received = state;
    }));

    updateState(makeApplicationUpdate());

    assert.deepEqual(received, getState());

    assert.equal(received.shape.scale, 100);
    assert.equal(received.color.hues[0][1], 255);
    assert.equal(received.catalog[0].name, "First Discovery");
    assert.equal(received.catalogSelection, FIRST_URL);
});

test("multiple application subscribers are notified once each", (t) => {
    let firstCalls = 0;
    let secondCalls = 0;

    t.after(subscribeToStateChanges(
        () => firstCalls++,
    ));

    t.after(subscribeToStateChanges(
        () => secondCalls++,
    ));

    updateState(makeApplicationUpdate());

    assert.equal(firstCalls, 1);
    assert.equal(secondCalls, 1);
});

test("nested coordinated updates share the outer notification batch", (t) => {
    const received = [];

    t.after(subscribeToStateChanges((state) => {
        received.push(state);
    }));

    t.after(eventBus.subscribe(
        "shape-state-changed",
        () => {
            updateState({
                color: {
                    n_blocks: 40,
                },
            });
        },
    ));

    updateState({
        shape: {
            scale: 200,
        },
    });

    assert.equal(received.length, 1);
    assert.equal(received[0].shape.scale, 200);
    assert.equal(received[0].color.n_blocks, 40);
});

test("application state subscriptions can be removed", (t) => {
    let calls = 0;

    const unsubscribe = subscribeToStateChanges(
        () => calls++,
    );

    t.after(unsubscribe);

    updateState(makeApplicationUpdate());

    unsubscribe();

    updateState({
        shape: {
            scale: 200,
        },
    });

    assert.equal(calls, 1);
});

test("application subscription removal is idempotent", () => {
    const unsubscribe = subscribeToStateChanges(
        () => {},
    );

    assert.doesNotThrow(() => {
        unsubscribe();
        unsubscribe();
    });
});

test("unsubscribed callbacks do not receive pending notifications", (t) => {
    let calls = 0;

    const unsubscribe = subscribeToStateChanges(
        () => calls++,
    );

    t.after(unsubscribe);

    t.after(eventBus.subscribe(
        "shape-state-changed",
        unsubscribe,
    ));

    updateState({
        shape: {
            scale: 200,
        },
        color: {
            n_blocks: 20,
        },
    });

    assert.equal(calls, 0);
});

test("application subscriptions reject invalid callbacks", () => {
    for (const callback of [
        null,
        undefined,
        42,
        {},
        "callback",
    ]) {
        assert.throws(
            () => subscribeToStateChanges(callback),
            TypeError,
        );
    }
});

test("coordinated updates preserve domain-specific notifications", (t) => {
    let colorCalls = 0;
    let shapeCalls = 0;

    t.after(eventBus.subscribe(
        "color-state-changed",
        () => colorCalls++,
    ));

    t.after(eventBus.subscribe(
        "shape-state-changed",
        () => shapeCalls++,
    ));

    updateState({
        color: makeColorUpdate(),
        shape: makeShapeUpdate(),
    });

    assert.equal(colorCalls, 1);
    assert.equal(shapeCalls, 1);
});

test("coordinated updates do not emit unrelated events", (t) => {
    const received = [];

    for (const name of [
        "file-json-fetched",
        "file-clean",
        "force-render-canvas",
    ]) {
        t.after(eventBus.subscribe(
            name,
            () => received.push(name),
        ));
    }

    updateState(makeApplicationUpdate());

    assert.deepEqual(received, []);
});

// === Reset ===

test("resetState restores mutable domain defaults", () => {
    updateState(makeApplicationUpdate());

    resetState();

    const state = getState();

    assert.deepEqual(
        state.color.toJSON(),
        new ColorInputs().toJSON(),
    );

    assert.deepEqual(
        state.shape.toJSON(),
        new ShapeInputs().toJSON(),
    );

    assert.deepEqual(
        state.file.toJSON(),
        new FileState().toJSON(),
    );

    assert.equal(state.catalogSelection, null);
    assert.equal(state.dropdownFileSelection, null);
});

test("resetState preserves the static discovery catalog", () => {
    updateState(makeApplicationUpdate());

    resetState();

    assert.deepEqual(
        getCatalogState().map((item) => item.toJSON()),
        makeCatalog(),
    );
});

test("resetState preserves the catalog load-once contract", (t) => {
    t.mock.method(console, "warn", () => {});

    resetState();

    assert.equal(
        setCatalogState([
            {
                name: "Replacement",
                mandart_url: "Replacement.mandart",
            },
        ]),
        false,
    );

    assert.deepEqual(
        getCatalogState().map((item) => item.toJSON()),
        makeCatalog(),
    );
});

test("resetState produces one application-wide notification", (t) => {
    updateState(makeApplicationUpdate());

    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    resetState();

    assert.equal(calls, 1);
});

test("reset notifications contain the resulting default state", (t) => {
    updateState(makeApplicationUpdate());

    let received;

    t.after(subscribeToStateChanges((state) => {
        received = state;
    }));

    resetState();

    assert.deepEqual(received, getState());

    assert.equal(received.catalogSelection, null);
    assert.equal(received.dropdownFileSelection, null);
});

test("resetting default application state does not notify subscribers", (t) => {
    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    resetState();

    assert.equal(calls, 0);
});

test("application state can be updated after a reset", () => {
    updateState(makeApplicationUpdate());

    resetState();

    assert.equal(
        updateState({
            shape: {
                scale: 500,
            },
            color: {
                n_blocks: 50,
            },
        }),
        true,
    );

    assert.equal(getState().shape.scale, 500);
    assert.equal(getState().color.n_blocks, 50);
});

test("application subscriptions remain active after reset", (t) => {
    updateState(makeApplicationUpdate());

    let calls = 0;

    t.after(subscribeToStateChanges(() => calls++));

    resetState();

    updateState({
        shape: {
            scale: 200,
        },
    });

    assert.equal(calls, 2);
});
