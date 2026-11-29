// ============================================================
// tests/color-utils.test.js
// ============================================================
// WHAT: Verify MandArt color utility functions.
//
// WHY: Protect color conversion, interpolation, palette
//      generation, contrast, and brightness calculations.
//
// REQ: Preserve RGB component ordering.
// REQ: Keep RGB components within the range 0-255.
// REQ: Preserve palette endpoints during interpolation.
// REQ: Use the native Node.js test runner.
//
// RUN: npm test
// ============================================================

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    rgbToHex,
    hexToRgb,
    createColorInterpolator,
    generatePalette,
    calculateContrastRatio,
    getComplementaryColor,
    adjustBrightness,
} from '../utils/color-utils.js';

// === RGB to Hex Conversion ===

test('rgbToHex converts primary colors', () => {
    assert.equal(rgbToHex(255, 0, 0), '#ff0000');
    assert.equal(rgbToHex(0, 255, 0), '#00ff00');
    assert.equal(rgbToHex(0, 0, 255), '#0000ff');
});

test('rgbToHex converts black and white', () => {
    assert.equal(rgbToHex(0, 0, 0), '#000000');
    assert.equal(rgbToHex(255, 255, 255), '#ffffff');
});

test('rgbToHex preserves leading zeros', () => {
    assert.equal(rgbToHex(1, 2, 3), '#010203');
});

test('rgbToHex rounds fractional components', () => {
    assert.equal(rgbToHex(127.6, 63.2, 191.5), '#803fc0');
});

test('rgbToHex clamps out-of-range components', () => {
    assert.equal(rgbToHex(-10, 300, 128), '#00ff80');
});

// === Hex to RGB Conversion ===

test('hexToRgb converts primary colors', () => {
    assert.deepEqual(hexToRgb('#ff0000'), { r: 255, g: 0, b: 0 });
    assert.deepEqual(hexToRgb('#00ff00'), { r: 0, g: 255, b: 0 });
    assert.deepEqual(hexToRgb('#0000ff'), { r: 0, g: 0, b: 255 });
});

test('hexToRgb accepts values without a hash prefix', () => {
    assert.deepEqual(hexToRgb('123456'), {
        r: 18,
        g: 52,
        b: 86,
    });
});

test('hexToRgb accepts uppercase hexadecimal values', () => {
    assert.deepEqual(hexToRgb('#ABCDEF'), {
        r: 171,
        g: 205,
        b: 239,
    });
});

test('RGB and hex conversions preserve color values', () => {
    const colors = [
        [0, 0, 0],
        [255, 255, 255],
        [12, 34, 56],
        [127, 128, 129],
        [255, 128, 0],
    ];

    for (const [r, g, b] of colors) {
        assert.deepEqual(hexToRgb(rgbToHex(r, g, b)), { r, g, b });
    }
});

// === Color Interpolation ===

test('interpolation preserves palette endpoints', () => {
    const interpolate = createColorInterpolator([
        [255, 0, 0],
        [0, 0, 255],
    ]);

    assert.deepEqual(interpolate(0), [255, 0, 0]);
    assert.deepEqual(interpolate(1), [0, 0, 255]);
});

test('interpolation calculates the midpoint', () => {
    const interpolate = createColorInterpolator([
        [255, 0, 0],
        [0, 0, 255],
    ]);

    assert.deepEqual(interpolate(0.5), [128, 0, 128]);
});

test('interpolation supports multiple color segments', () => {
    const interpolate = createColorInterpolator([
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
    ]);

    assert.deepEqual(interpolate(0), [255, 0, 0]);
    assert.deepEqual(interpolate(0.25), [128, 128, 0]);
    assert.deepEqual(interpolate(0.5), [0, 255, 0]);
    assert.deepEqual(interpolate(0.75), [0, 128, 128]);
    assert.deepEqual(interpolate(1), [0, 0, 255]);
});

test('interpolation clamps positions outside the valid range', () => {
    const interpolate = createColorInterpolator([
        [255, 0, 0],
        [0, 0, 255],
    ]);

    assert.deepEqual(interpolate(-1), [255, 0, 0]);
    assert.deepEqual(interpolate(2), [0, 0, 255]);
});

test('interpolation rejects fewer than two colors', () => {
    assert.throws(() => createColorInterpolator([]));
    assert.throws(() => createColorInterpolator([[255, 0, 0]]));
});

test('interpolation does not modify input colors', () => {
    const colors = [
        [255, 0, 0],
        [0, 0, 255],
    ];

    const original = structuredClone(colors);
    const interpolate = createColorInterpolator(colors);

    interpolate(0.25);
    interpolate(0.5);
    interpolate(0.75);

    assert.deepEqual(colors, original);
});

// === Palette Generation ===

test('generatePalette produces the requested number of colors', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.equal(generatePalette(hues, 10).length, 10);
});

test('generatePalette defaults to 256 colors', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.equal(generatePalette(hues).length, 256);
});

test('generatePalette preserves endpoints and midpoint', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.deepEqual(generatePalette(hues, 3), [
        [255, 0, 0],
        [128, 0, 128],
        [0, 0, 255],
    ]);
});

test('generatePalette preserves supplied color order', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 255, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.deepEqual(generatePalette(hues, 3), [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
    ]);
});

test('generatePalette returns black for an empty palette', () => {
    assert.deepEqual(generatePalette([], 3), [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
    ]);
});

test('generatePalette is deterministic', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.deepEqual(
        generatePalette(hues, 20),
        generatePalette(hues, 20),
    );
});

// === Color Contrast ===

test('identical colors have a contrast ratio of one', () => {
    assert.equal(
        calculateContrastRatio([127, 127, 127], [127, 127, 127]),
        1,
    );
});

test('black and white have maximum contrast', () => {
    const ratio = calculateContrastRatio(
        [0, 0, 0],
        [255, 255, 255],
    );

    assert.ok(Math.abs(ratio - 21) < 1e-10);
});

test('contrast ratio is independent of argument order', () => {
    const first = [255, 0, 0];
    const second = [0, 0, 255];

    assert.equal(
        calculateContrastRatio(first, second),
        calculateContrastRatio(second, first),
    );
});

// === Complementary Colors ===

test('getComplementaryColor inverts RGB components', () => {
    assert.deepEqual(
        getComplementaryColor([255, 0, 0]),
        [0, 255, 255],
    );

    assert.deepEqual(
        getComplementaryColor([12, 34, 56]),
        [243, 221, 199],
    );
});

test('complementary color transformation is reversible', () => {
    const original = [12, 34, 56];

    assert.deepEqual(
        getComplementaryColor(getComplementaryColor(original)),
        original,
    );
});

// === Brightness Adjustment ===

test('brightness factor of one preserves color', () => {
    assert.deepEqual(
        adjustBrightness([100, 150, 200], 1),
        [100, 150, 200],
    );
});

test('brightness factor of zero produces black', () => {
    assert.deepEqual(
        adjustBrightness([100, 150, 200], 0),
        [0, 0, 0],
    );
});

test('brightness adjustment supports darkening', () => {
    assert.deepEqual(
        adjustBrightness([100, 150, 200], 0.5),
        [50, 75, 100],
    );
});

test('brightness adjustment clamps excessive values', () => {
    assert.deepEqual(
        adjustBrightness([100, 150, 200], 2),
        [200, 255, 255],
    );
});

test('brightness adjustment does not modify the original color', () => {
    const original = [100, 150, 200];

    adjustBrightness(original, 0.5);

    assert.deepEqual(original, [100, 150, 200]);
});

// === Color Utility Regression Tests ===

test('hexToRgb rejects malformed hexadecimal colors', () => {
    const invalidColors = [
        '',
        '#123',
        '#12345',
        '#1234567',
        '#zzzzzz',
        '#12gg34',
        'red',
        null,
        undefined,
        123456,
    ];

    for (const color of invalidColors) {
        assert.throws(
            () => hexToRgb(color),
            /Invalid hexadecimal color/,
        );
    }
});

test('interpolation endpoint does not expose source color', () => {
    const colors = [
        [255, 0, 0],
        [0, 0, 255],
    ];

    const interpolate = createColorInterpolator(colors);
    const endpoint = interpolate(1);

    endpoint[0] = 100;

    assert.deepEqual(colors[1], [0, 0, 255]);
});

test('generatePalette supports a single hue', () => {
    const hues = [{ r: 12, g: 34, b: 56 }];

    const palette = generatePalette(hues, 3);

    assert.deepEqual(palette, [
        [12, 34, 56],
        [12, 34, 56],
        [12, 34, 56],
    ]);

    // REQ: Each palette entry must be independently editable.
    palette[0][0] = 100;

    assert.deepEqual(palette[1], [12, 34, 56]);
    assert.deepEqual(palette[2], [12, 34, 56]);
});

test('generatePalette supports a single output color', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.deepEqual(generatePalette(hues, 1), [
        [255, 0, 0],
    ]);
});

test('empty palette entries are independently editable', () => {
    const palette = generatePalette([], 3);

    palette[0][0] = 255;

    assert.deepEqual(palette, [
        [255, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
    ]);
});

test('generatePalette handles valid and invalid step counts', () => {
    const hues = [
        { r: 255, g: 0, b: 0 },
        { r: 0, g: 0, b: 255 },
    ];

    assert.deepEqual(generatePalette(hues, 0), []);

    for (const steps of [-1, 1.5, NaN, Infinity, '3']) {
        assert.throws(
            () => generatePalette(hues, steps),
            RangeError,
        );
    }
});
