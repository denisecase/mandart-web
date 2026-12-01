// ============================================================
// tests/palette-actions.test.js
// ============================================================
//
// WHAT: Verify creative palette operations.
//
// WHY: Artistic exploration must preserve mathematical geometry
//      and allow reliable restoration of original artwork colors.
//
// REQ: Preserve shape state and file identity.
// REQ: Preserve original artwork snapshots.
// REQ: Preserve exterior palette size and ordering.
// REQ: Preserve Mand color and spacing during randomization.
// REQ: Restore the complete original artistic interpretation.
// REQ: Reject restoration when no matching original exists.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
    getState,
    updateState,
    resetState,
} from "../state/state-all.js";

import {
    getColorState,
    updateColorState,
    subscribeToColorState,
} from "../state/state-color-inputs.js";

import {
    getOriginalColorInputs,
    randomizePalette,
    restoreOriginalColors,
} from "../services/actions-palette.js";

// ============================================================
// TEST FIXTURES
// ============================================================

function makeOriginalColors() {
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

function loadTestArtwork() {
    const original = makeOriginalColors();

    updateState({
        color: original,
        file: {
            currentFilename: "TestArtwork",
            source: "catalog",
            lastLoaded: {
                filename: "TestArtwork",
                shapeInputs: getState().shape,
                colorInputs: original,
            },
        },
    });
}

beforeEach(() => {
    resetState();
    loadTestArtwork();
});

// ============================================================
// RANDOM PALETTE TESTS
// ============================================================

test("randomizePalette replaces exterior RGB components", () => {
    assert.equal(randomizePalette(() => 0.5), true);

    assert.deepEqual(getColorState().hues, [
        [1, 128, 128, 128],
        [2, 128, 128, 128],
        [3, 128, 128, 128],
    ]);
});

test("randomizePalette preserves palette size and numbering", () => {
    const before = getColorState();

    randomizePalette(() => 0.5);

    const after = getColorState();

    assert.equal(after.n_colors, before.n_colors);

    assert.deepEqual(
        after.hues.map((hue) => hue[0]),
        before.hues.map((hue) => hue[0]),
    );
});

test("randomizePalette derives colors from randomized hues", () => {
    randomizePalette(() => 0.5);

    const color = getColorState();

    assert.deepEqual(
        color.colors,
        color.hues.map((hue) => hue.slice(1)),
    );
});

test("randomizePalette preserves Mand interior color", () => {
    const before = getColorState();

    randomizePalette(() => 0.5);

    assert.deepEqual(
        getColorState().mand_color,
        before.mand_color,
    );
});

test("randomizePalette preserves color spacing parameters", () => {
    const before = getColorState();

    randomizePalette(() => 0.5);

    const after = getColorState();

    assert.equal(after.n_blocks, before.n_blocks);

    assert.equal(
        after.spacing_color_far,
        before.spacing_color_far,
    );

    assert.equal(
        after.spacing_color_near,
        before.spacing_color_near,
    );

    assert.equal(after.y_y_input, before.y_y_input);
});

test("randomizePalette preserves mathematical geometry", () => {
    const before = getState().shape;

    randomizePalette(() => 0.5);

    assert.deepEqual(getState().shape, before);
});

test("randomizePalette preserves file state", () => {
    const before = getState().file;

    randomizePalette(() => 0.5);

    assert.deepEqual(getState().file, before);
});

test("randomizePalette supports minimum RGB values", () => {
    randomizePalette(() => 0);

    assert.ok(
        getColorState().colors.every(
            (color) => color.every((value) => value === 0),
        ),
    );
});

test("randomizePalette supports maximum RGB values", () => {
    randomizePalette(() => 0.999999);

    assert.ok(
        getColorState().colors.every(
            (color) => color.every((value) => value === 255),
        ),
    );
});

test("randomizePalette rejects an empty palette", () => {
    updateColorState({ hues: [] });

    assert.equal(randomizePalette(() => 0.5), false);
});

test("randomizePalette emits one color-state notification", () => {
    let notifications = 0;

    const unsubscribe = subscribeToColorState(() => {
        notifications++;
    });

    try {
        randomizePalette(() => 0.5);

        assert.equal(notifications, 1);
    } finally {
        unsubscribe();
    }
});

// ============================================================
// RESTORATION TESTS
// ============================================================

test("restoreOriginalColors restores the original palette", () => {
    const original = getColorState();

    randomizePalette(() => 0.5);

    assert.equal(restoreOriginalColors(), true);

    assert.deepEqual(getColorState(), original);
});

test("restoreOriginalColors restores complete artistic inputs", () => {
    const original = getColorState();

    updateColorState({
        n_blocks: 50,
        spacing_color_far: 5,
        spacing_color_near: 2,
        y_y_input: 0.75,
        mand_color: [200, 100, 50],
        hues: [
            [1, 10, 20, 30],
        ],
    });

    assert.equal(restoreOriginalColors(), true);

    assert.deepEqual(getColorState(), original);
});

test("restoreOriginalColors preserves mathematical geometry", () => {
    const before = getState().shape;

    randomizePalette(() => 0.5);
    restoreOriginalColors();

    assert.deepEqual(getState().shape, before);
});

test("restoreOriginalColors preserves file state", () => {
    const before = getState().file;

    randomizePalette(() => 0.5);
    restoreOriginalColors();

    assert.deepEqual(getState().file, before);
});

test("restoreOriginalColors rejects a missing original", () => {
    updateState({
        file: { lastLoaded: null },
    });

    const before = getColorState();

    assert.equal(restoreOriginalColors(), false);

    assert.deepEqual(getColorState(), before);
});

test("restoreOriginalColors rejects a previous artwork snapshot", () => {
    updateState({
        file: { currentFilename: "DifferentArtwork" },
    });

    const before = getColorState();

    assert.equal(restoreOriginalColors(), false);

    assert.deepEqual(getColorState(), before);
});

test("getOriginalColorInputs returns independent snapshots", () => {
    const first = getOriginalColorInputs();

    first.hues[0][1] = 123;

    const second = getOriginalColorInputs();

    assert.equal(second.hues[0][1], 255);
});

test("restoring unchanged colors emits no notification", () => {
    let notifications = 0;

    const unsubscribe = subscribeToColorState(() => {
        notifications++;
    });

    try {
        assert.equal(restoreOriginalColors(), true);

        assert.equal(notifications, 0);
    } finally {
        unsubscribe();
    }
});

test("original colors survive repeated artistic experimentation", () => {
    const original = getColorState();

    randomizePalette(() => 0.1);
    randomizePalette(() => 0.5);
    randomizePalette(() => 0.9);

    restoreOriginalColors();

    assert.deepEqual(getColorState(), original);
});
