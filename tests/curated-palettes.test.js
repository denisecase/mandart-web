// ============================================================
// tests/curated-palettes.test.js
// ============================================================
//
// WHAT: Verify curated artistic palette operations.
//
// WHY: Curated palettes must preserve mathematical geometry
//      and integrate with existing artistic editing features.
//
// REQ: Preserve locked palette colors.
// REQ: Preserve palette size and ordering.
// REQ: Preserve Mand color and color spacing.
// REQ: Preserve mathematical geometry and file identity.
// REQ: Support Undo and Redo.
// REQ: Protect shared palette definitions.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
    CURATED_PALETTES,
} from "../data/curated-palettes.js";

import {
    applyCuratedPalette,
    sampleCuratedPalette,
} from "../services/actions-palette.js";

import {
    getState,
    resetState,
    updateState,
} from "../state/state-all.js";

import {
    getColorState,
    updateColorState,
    subscribeToColorState,
} from "../state/state-color-inputs.js";

import {
    resetPaletteLocks,
    toggleColorLock,
    getPaletteLocks,
} from "../state/state-palette-locks.js";

import {
    initColorHistory,
    resetColorHistory,
    synchronizeHistoryLocks,
    canUndoColor,
    undoColor,
    redoColor,
} from "../state/state-color-history.js";

// ============================================================
// TEST FIXTURES
// ============================================================

beforeEach(() => {
    resetState();
    resetPaletteLocks();

    updateState({
        color: {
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
        },
        file: {
            currentFilename: "TestArtwork",
            source: "catalog",
        },
    });

    initColorHistory();
    resetColorHistory();
});

// ============================================================
// PALETTE DEFINITIONS
// ============================================================

test("curated palette collection is nonempty", () => {
    assert.ok(CURATED_PALETTES.length > 0);
});

test("curated palette identifiers are unique", () => {
    const ids = CURATED_PALETTES.map(
        (palette) => palette.id,
    );

    assert.equal(new Set(ids).size, ids.length);
});

test("curated palette names are valid", () => {
    for (const palette of CURATED_PALETTES) {
        assert.ok(palette.id.trim().length > 0);
        assert.ok(palette.name.trim().length > 0);
    }
});

test("curated palette colors are valid hexadecimal RGB", () => {
    for (const palette of CURATED_PALETTES) {
        assert.ok(palette.colors.length >= 2);

        for (const color of palette.colors) {
            assert.match(color, /^#[0-9a-fA-F]{6}$/);
        }
    }
});

test("curated palette definitions are immutable", () => {
    assert.ok(Object.isFrozen(CURATED_PALETTES));

    for (const palette of CURATED_PALETTES) {
        assert.ok(Object.isFrozen(palette));
        assert.ok(Object.isFrozen(palette.colors));
    }
});

// ============================================================
// PALETTE SAMPLING
// ============================================================

test("sampling preserves the first palette endpoint", () => {
    assert.deepEqual(
        sampleCuratedPalette(
            ["#FF0000", "#0000FF"],
            0,
        ),
        [255, 0, 0],
    );
});

test("sampling preserves the last palette endpoint", () => {
    assert.deepEqual(
        sampleCuratedPalette(
            ["#FF0000", "#0000FF"],
            1,
        ),
        [0, 0, 255],
    );
});

test("sampling interpolates adjacent RGB colors", () => {
    assert.deepEqual(
        sampleCuratedPalette(
            ["#FF0000", "#0000FF"],
            0.5,
        ),
        [128, 0, 128],
    );
});

test("sampling preserves intermediate palette stops", () => {
    assert.deepEqual(
        sampleCuratedPalette(
            ["#FF0000", "#00FF00", "#0000FF"],
            0.5,
        ),
        [0, 255, 0],
    );
});

// ============================================================
// ARTISTIC PALETTE APPLICATION
// ============================================================

test("curated palette replaces exterior colors", () => {
    const original = getColorState();

    assert.equal(applyCuratedPalette("ocean"), true);

    assert.notDeepEqual(
        getColorState().hues,
        original.hues,
    );
});

test("curated palette preserves palette size and ordering", () => {
    const original = getColorState();

    applyCuratedPalette("ocean");

    const current = getColorState();

    assert.equal(
        current.n_colors,
        original.n_colors,
    );

    assert.deepEqual(
        current.hues.map((hue) => hue[0]),
        original.hues.map((hue) => hue[0]),
    );
});

test("curated palette preserves Mand interior color", () => {
    const original = getColorState();

    applyCuratedPalette("fire");

    assert.deepEqual(
        getColorState().mand_color,
        original.mand_color,
    );
});

test("curated palette preserves color spacing", () => {
    const original = getColorState();

    applyCuratedPalette("autumn");

    const current = getColorState();

    assert.equal(current.n_blocks, original.n_blocks);

    assert.equal(
        current.spacing_color_far,
        original.spacing_color_far,
    );

    assert.equal(
        current.spacing_color_near,
        original.spacing_color_near,
    );

    assert.equal(
        current.y_y_input,
        original.y_y_input,
    );
});

test("curated palette preserves mathematical geometry", () => {
    const original = getState().shape;

    applyCuratedPalette("northern-lights");

    assert.deepEqual(getState().shape, original);
});

test("curated palette preserves file state", () => {
    const original = getState().file;

    applyCuratedPalette("wildflowers");

    assert.deepEqual(getState().file, original);
});

test("curated palette preserves locked colors", () => {
    const original = getColorState();

    toggleColorLock(1);

    applyCuratedPalette("fire");

    assert.deepEqual(
        getColorState().hues[1],
        original.hues[1],
    );

    assert.notDeepEqual(
        getColorState().hues[0],
        original.hues[0],
    );
});

test("curated palette preserves lock metadata", () => {
    toggleColorLock(1);

    const original = getPaletteLocks();

    applyCuratedPalette("ocean");

    assert.deepEqual(
        getPaletteLocks(),
        original,
    );
});

test("all locked colors prevent curated palette changes", () => {
    const original = getColorState();

    toggleColorLock(0);
    toggleColorLock(1);
    toggleColorLock(2);

    applyCuratedPalette("fire");

    assert.deepEqual(
        getColorState(),
        original,
    );
});

test("unknown curated palette is rejected", () => {
    const original = getColorState();

    assert.equal(
        applyCuratedPalette("unknown-palette"),
        false,
    );

    assert.deepEqual(
        getColorState(),
        original,
    );
});

test("curated palette rejects empty exterior palette", () => {
    updateColorState({ hues: [] });

    assert.equal(
        applyCuratedPalette("ocean"),
        false,
    );
});

test("single-color artwork samples palette midpoint", () => {
    updateColorState({
        hues: [[1, 255, 0, 0]],
    });

    applyCuratedPalette("monochrome");

    assert.deepEqual(
        getColorState().hues,
        [[1, 136, 136, 136]],
    );
});

test("curated palette supports more than five colors", () => {
    updateColorState({
        hues: Array.from(
            { length: 12 },
            (_, index) => [
                index + 1, 255, 0, 0,
            ],
        ),
    });

    applyCuratedPalette("ocean");

    assert.equal(
        getColorState().n_colors,
        12,
    );
});

test("curated palette emits one color-state notification", () => {
    let notifications = 0;

    const unsubscribe = subscribeToColorState(() => {
        notifications++;
    });

    try {
        applyCuratedPalette("fire");

        assert.equal(notifications, 1);
    } finally {
        unsubscribe();
    }
});

// ============================================================
// ARTISTIC HISTORY INTEGRATION
// ============================================================

test("curated palette application can be undone", () => {
    const original = getColorState();

    applyCuratedPalette("ocean");

    assert.equal(canUndoColor(), true);
    assert.equal(undoColor(), true);

    assert.deepEqual(
        getColorState(),
        original,
    );

    assert.equal(canUndoColor(), false);
});

test("curated palette application can be redone", () => {
    applyCuratedPalette("fire");

    const applied = getColorState();

    undoColor();

    assert.equal(redoColor(), true);

    assert.deepEqual(
        getColorState(),
        applied,
    );
});

test("applying an unchanged curated palette creates no history", () => {
    applyCuratedPalette("ocean");

    resetColorHistory();

    applyCuratedPalette("ocean");

    assert.equal(canUndoColor(), false);
});

test("Undo preserves locks during curated palette changes", () => {
    toggleColorLock(1);
    synchronizeHistoryLocks();

    const original = getPaletteLocks();

    applyCuratedPalette("autumn");

    undoColor();

    assert.deepEqual(
        getPaletteLocks(),
        original,
    );
});

test("every curated palette can be applied", () => {
    for (const palette of CURATED_PALETTES) {
        assert.equal(
            applyCuratedPalette(palette.id),
            true,
        );
    }
});
