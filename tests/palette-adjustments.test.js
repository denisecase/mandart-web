// ============================================================
// tests/palette-adjustments.test.js
// ============================================================
//
// WHAT: Verify artistic color and spacing transformations.
//
// REQ: Preserve mathematical geometry and file identity.
// REQ: Preserve palette locks.
// REQ: Preserve numerical color input constraints.
// REQ: Support artistic Undo and Redo.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
    rgbToHsv,
    hsvToRgb,
    transformColorHsv,
} from "../utils/color-utils.js";

import {
    adjustPaletteColors,
    applyColorSpacing,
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

function makeSpacing() {
    return {
        n_blocks: 60,
        spacing_color_far: 5.25,
        spacing_color_near: 15.75,
        y_y_input: 0.35,
    };
}

beforeEach(() => {
    resetState();
    resetPaletteLocks();

    updateState({
        color: {
            ...makeSpacing(),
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
// HSV CONVERSION
// ============================================================

test("red converts to HSV", () => {
    assert.deepEqual(
        rgbToHsv([255, 0, 0]),
        [0, 1, 1],
    );
});

test("green converts to HSV", () => {
    assert.deepEqual(
        rgbToHsv([0, 255, 0]),
        [120, 1, 1],
    );
});

test("blue converts to HSV", () => {
    assert.deepEqual(
        rgbToHsv([0, 0, 255]),
        [240, 1, 1],
    );
});

test("black converts safely to HSV", () => {
    assert.deepEqual(
        rgbToHsv([0, 0, 0]),
        [0, 0, 0],
    );
});

test("white converts safely to HSV", () => {
    assert.deepEqual(
        rgbToHsv([255, 255, 255]),
        [0, 0, 1],
    );
});

test("HSV conversion preserves representative RGB colors", () => {
    const colors = [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
        [12, 34, 56],
        [128, 128, 128],
        [240, 180, 24],
        [255, 255, 255],
        [0, 0, 0],
    ];

    for (const rgb of colors) {
        assert.deepEqual(
            hsvToRgb(rgbToHsv(rgb)),
            rgb,
        );
    }
});

test("positive hue rotation wraps around", () => {
    assert.deepEqual(
        hsvToRgb([480, 1, 1]),
        [0, 255, 0],
    );
});

test("negative hue rotation wraps around", () => {
    assert.deepEqual(
        hsvToRgb([-120, 1, 1]),
        [0, 0, 255],
    );
});

test("HSV saturation and brightness are clamped", () => {
    assert.deepEqual(
        hsvToRgb([0, 2, 2]),
        [255, 0, 0],
    );
});

test("neutral transformations preserve fractional RGB values", () => {
    const color = [12.5, 34.25, 56.75];

    assert.deepEqual(
        transformColorHsv(color),
        color,
    );
});

// ============================================================
// GLOBAL ARTISTIC ADJUSTMENTS
// ============================================================

test("hue rotation transforms the entire palette", () => {
    assert.equal(
        adjustPaletteColors({ hueShift: 120 }),
        true,
    );

    assert.deepEqual(getColorState().hues, [
        [1, 0, 255, 0],
        [2, 0, 0, 255],
        [3, 255, 0, 0],
    ]);
});

test("zero saturation creates grayscale colors", () => {
    adjustPaletteColors({
        saturationFactor: 0,
    });

    assert.deepEqual(getColorState().colors, [
        [255, 255, 255],
        [255, 255, 255],
        [255, 255, 255],
    ]);
});

test("half brightness darkens exterior colors", () => {
    adjustPaletteColors({
        brightnessFactor: 0.5,
    });

    assert.deepEqual(getColorState().colors, [
        [128, 0, 0],
        [0, 128, 0],
        [0, 0, 128],
    ]);
});

test("zero brightness creates black exterior colors", () => {
    adjustPaletteColors({
        brightnessFactor: 0,
    });

    assert.deepEqual(getColorState().colors, [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
    ]);
});

test("global adjustments preserve locked colors", () => {
    toggleColorLock(1);
    synchronizeHistoryLocks();

    const original = getColorState();

    adjustPaletteColors({
        hueShift: 120,
        saturationFactor: 0.5,
        brightnessFactor: 0.5,
    });

    assert.deepEqual(
        getColorState().hues[1],
        original.hues[1],
    );
});

test("global adjustments preserve Mand interior color", () => {
    const original = getColorState();

    adjustPaletteColors({
        brightnessFactor: 0.5,
    });

    assert.deepEqual(
        getColorState().mand_color,
        original.mand_color,
    );
});

test("global adjustments preserve color spacing", () => {
    adjustPaletteColors({ hueShift: 60 });

    const color = getColorState();

    for (const [key, value] of Object.entries(
        makeSpacing(),
    )) {
        assert.equal(color[key], value);
    }
});

test("global adjustments preserve palette count and ordering", () => {
    const original = getColorState();

    adjustPaletteColors({ hueShift: 60 });

    const color = getColorState();

    assert.equal(color.n_colors, original.n_colors);

    assert.deepEqual(
        color.hues.map((hue) => hue[0]),
        original.hues.map((hue) => hue[0]),
    );
});

test("global adjustments preserve geometry and file state", () => {
    const original = getState();

    adjustPaletteColors({ hueShift: 60 });

    assert.deepEqual(getState().shape, original.shape);
    assert.deepEqual(getState().file, original.file);
});

test("invalid global adjustments leave color state unchanged", () => {
    const original = getColorState();

    for (const adjustments of [
        { hueShift: NaN },
        { saturationFactor: -1 },
        { brightnessFactor: Infinity },
        { brightnessFactor: -1 },
    ]) {
        assert.equal(
            adjustPaletteColors(adjustments),
            false,
        );

        assert.deepEqual(getColorState(), original);
    }
});

test("neutral adjustments create no history entry", () => {
    assert.equal(adjustPaletteColors(), true);

    assert.equal(canUndoColor(), false);
});

test("global adjustments reject an empty palette", () => {
    updateColorState({ hues: [] });

    assert.equal(
        adjustPaletteColors({ hueShift: 60 }),
        false,
    );
});

test("global adjustments emit one color notification", () => {
    let notifications = 0;

    const unsubscribe = subscribeToColorState(() => {
        notifications++;
    });

    try {
        adjustPaletteColors({
            hueShift: 60,
            saturationFactor: 0.5,
            brightnessFactor: 0.5,
        });

        assert.equal(notifications, 1);
    } finally {
        unsubscribe();
    }
});

test("global adjustments support Undo and Redo", () => {
    const original = getColorState();

    adjustPaletteColors({
        hueShift: 60,
        brightnessFactor: 0.5,
    });

    const adjusted = getColorState();

    assert.equal(undoColor(), true);
    assert.deepEqual(getColorState(), original);

    assert.equal(redoColor(), true);
    assert.deepEqual(getColorState(), adjusted);
});

// ============================================================
// COLOR SPACING
// ============================================================

test("color spacing preserves fractional parameter values", () => {
    const spacing = {
        n_blocks: 40,
        spacing_color_far: 2.125,
        spacing_color_near: 7.625,
        y_y_input: 0.375,
    };

    assert.equal(applyColorSpacing(spacing), true);

    const color = getColorState();

    for (const [key, value] of Object.entries(spacing)) {
        assert.equal(color[key], value);
    }
});

test("color spacing preserves palette and Mand color", () => {
    const original = getColorState();

    applyColorSpacing({
        ...makeSpacing(),
        n_blocks: 40,
    });

    const color = getColorState();

    assert.deepEqual(color.hues, original.hues);

    assert.deepEqual(
        color.mand_color,
        original.mand_color,
    );
});

test("color spacing preserves geometry and file state", () => {
    const original = getState();

    applyColorSpacing({
        ...makeSpacing(),
        n_blocks: 40,
    });

    assert.deepEqual(getState().shape, original.shape);
    assert.deepEqual(getState().file, original.file);
});

test("invalid color spacing leaves state unchanged", () => {
    const original = getColorState();

    for (const invalid of [
        { n_blocks: 0 },
        { n_blocks: 1.5 },
        { n_blocks: 101 },
        { spacing_color_far: 0 },
        { spacing_color_near: -1 },
        { y_y_input: -0.1 },
        { y_y_input: 1.1 },
        { y_y_input: NaN },
    ]) {
        assert.equal(
            applyColorSpacing({
                ...makeSpacing(),
                ...invalid,
            }),
            false,
        );

        assert.deepEqual(getColorState(), original);
    }
});

test("color spacing rejects an empty palette", () => {
    updateColorState({ hues: [] });

    assert.equal(
        applyColorSpacing(makeSpacing()),
        false,
    );
});

test("color spacing emits one color notification", () => {
    let notifications = 0;

    const unsubscribe = subscribeToColorState(() => {
        notifications++;
    });

    try {
        applyColorSpacing({
            ...makeSpacing(),
            n_blocks: 40,
            spacing_color_far: 7.5,
        });

        assert.equal(notifications, 1);
    } finally {
        unsubscribe();
    }
});

test("color spacing supports Undo and Redo", () => {
    const original = getColorState();

    applyColorSpacing({
        ...makeSpacing(),
        n_blocks: 40,
        spacing_color_near: 7.5,
    });

    const adjusted = getColorState();

    assert.equal(undoColor(), true);
    assert.deepEqual(getColorState(), original);

    assert.equal(redoColor(), true);
    assert.deepEqual(getColorState(), adjusted);
});
