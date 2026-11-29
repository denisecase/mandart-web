// ============================================================
// tests/color-inputs.test.js
// ============================================================
// WHAT: Verify the MandArt ColorInputs model.
//
// WHY: Color inputs determine the artistic appearance of an
//      image without changing its underlying mathematical grid.
//
// REQ: Preserve color parameters and their precision.
// REQ: Normalize supported hue representations.
// REQ: Preserve palette ordering according to hue numbers.
// REQ: Derive colors and n_colors from hues.
// REQ: Protect nested arrays from unintended shared mutations.
// REQ: Support portable JSON serialization.
//
// RUN: npm test
// ============================================================

import { test } from 'node:test';
import assert from 'node:assert/strict';

import ColorInputs from '../models/ColorInputs.js';

// === Test Fixtures ===

const DEFAULT_COLOR = {
    n_blocks: 10,
    spacing_color_far: 1,
    spacing_color_near: 1,
    y_y_input: 0.5,
    mand_color: [0, 0, 0],
    colors: [],
    hues: [],
    n_colors: 0,
};

function makeHues() {
    return [
        [1, 255, 0, 0],
        [2, 0, 255, 0],
        [3, 0, 0, 255],
    ];
}

function makeColors() {
    return [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
    ];
}

// === Model Defaults ===

test('ColorInputs provides the expected defaults', () => {
    const color = new ColorInputs();

    assert.deepEqual(color.toJSON(), DEFAULT_COLOR);
});

test('ColorInputs preserves supplied scalar parameters', () => {
    const color = new ColorInputs({
        n_blocks: 20,
        spacing_color_far: 2.5,
        spacing_color_near: 0.75,
        y_y_input: 0.25,
    });

    assert.equal(color.n_blocks, 20);
    assert.equal(color.spacing_color_far, 2.5);
    assert.equal(color.spacing_color_near, 0.75);
    assert.equal(color.y_y_input, 0.25);
});

test('ColorInputs preserves defaults for omitted parameters', () => {
    const color = new ColorInputs({ n_blocks: 20 });

    assert.deepEqual(color.toJSON(), {
        ...DEFAULT_COLOR,
        n_blocks: 20,
    });
});

test('ColorInputs preserves zero Y-Y adjustment', () => {
    const color = new ColorInputs({ y_y_input: 0 });

    assert.equal(color.y_y_input, 0);
});

test('ColorInputs preserves fractional color spacing', () => {
    const color = new ColorInputs({
        spacing_color_far: 1.23456789,
        spacing_color_near: 0.123456789,
    });

    assert.equal(color.spacing_color_far, 1.23456789);
    assert.equal(color.spacing_color_near, 0.123456789);
});

// === Mandelbrot Interior Color ===

test('ColorInputs accepts an RGB array', () => {
    const color = new ColorInputs({
        mand_color: [12, 34, 56],
    });

    assert.deepEqual(color.mand_color, [12, 34, 56]);
});

test('ColorInputs normalizes an RGB object', () => {
    const color = new ColorInputs({
        mand_color: { r: 12, g: 34, b: 56 },
    });

    assert.deepEqual(color.mand_color, [12, 34, 56]);
});

test('ColorInputs copies the supplied Mandelbrot color', () => {
    const original = [12, 34, 56];

    const color = new ColorInputs({
        mand_color: original,
    });

    original[0] = 255;

    assert.deepEqual(color.mand_color, [12, 34, 56]);
});

test('ColorInputs preserves fractional RGB components', () => {
    const color = new ColorInputs({
        mand_color: [12.5, 34.25, 56.75],
    });

    assert.deepEqual(color.mand_color, [12.5, 34.25, 56.75]);
});

// === Hue Normalization ===

test('ColorInputs accepts hue arrays', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs normalizes numeric hue objects', () => {
    const color = new ColorInputs({
        hues: [
            { num: 1, r: 255, g: 0, b: 0 },
            { num: 2, r: 0, g: 255, b: 0 },
            { num: 3, r: 0, g: 0, b: 255 },
        ],
    });

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs supports mixed hue representations', () => {
    const color = new ColorInputs({
        hues: [
            [1, 255, 0, 0],
            { num: 2, r: 0, g: 255, b: 0 },
            [3, 0, 0, 255],
        ],
    });

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs sorts hues by hue number', () => {
    const color = new ColorInputs({
        hues: [
            [3, 0, 0, 255],
            [1, 255, 0, 0],
            [2, 0, 255, 0],
        ],
    });

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs renumbers hues consecutively', () => {
    const color = new ColorInputs({
        hues: [
            [30, 0, 0, 255],
            [10, 255, 0, 0],
            [20, 0, 255, 0],
        ],
    });

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs preserves a single hue', () => {
    const color = new ColorInputs({
        hues: [[1, 12, 34, 56]],
    });

    assert.deepEqual(color.hues, [[1, 12, 34, 56]]);
    assert.deepEqual(color.colors, [[12, 34, 56]]);
    assert.equal(color.n_colors, 1);
});

test('ColorInputs supports an empty hue list', () => {
    const color = new ColorInputs({ hues: [] });

    assert.deepEqual(color.hues, []);
    assert.deepEqual(color.colors, []);
    assert.equal(color.n_colors, 0);
});

// === Derived Color Properties ===

test('ColorInputs derives colors from hues', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    assert.deepEqual(color.colors, makeColors());
});

test('ColorInputs derives n_colors from hues', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    assert.equal(color.n_colors, 3);
});

test('ColorInputs derives n_colors rather than trusting supplied count', () => {
    const color = new ColorInputs({
        hues: makeHues(),
        n_colors: 100,
    });

    assert.equal(color.n_colors, 3);
});

test('ColorInputs derives colors rather than trusting conflicting colors', () => {
    const color = new ColorInputs({
        hues: makeHues(),
        colors: [[100, 100, 100]],
    });

    assert.deepEqual(color.colors, makeColors());
});

test('updateColorsFromHues regenerates derived RGB values', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    color.hues[0][1] = 100;

    color.updateColorsFromHues();

    assert.deepEqual(color.colors[0], [100, 0, 0]);
});

test('updateColorsFromHues respects hue numbering', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    color.hues.reverse();

    color.updateColorsFromHues();

    assert.deepEqual(color.colors, makeColors());
});

test('updateNColorsFromHues recalculates the palette size', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    color.hues.pop();

    color.updateNColorsFromHues();

    assert.equal(color.n_colors, 2);
});

// === Independent Mutable Data ===

test('ColorInputs does not modify the supplied hue ordering', () => {
    const original = [
        [3, 0, 0, 255],
        [1, 255, 0, 0],
        [2, 0, 255, 0],
    ];

    new ColorInputs({ hues: original });

    assert.deepEqual(original, [
        [3, 0, 0, 255],
        [1, 255, 0, 0],
        [2, 0, 255, 0],
    ]);
});

test('ColorInputs copies nested hue arrays', () => {
    const original = makeHues();

    const color = new ColorInputs({
        hues: original,
    });

    original[0][1] = 100;

    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs instances have independent palettes', () => {
    const original = makeHues();

    const first = new ColorInputs({ hues: original });
    const second = new ColorInputs({ hues: original });

    first.hues[0][1] = 100;

    assert.deepEqual(second.hues, makeHues());
});

test('ColorInputs default arrays are independent', () => {
    const first = new ColorInputs();
    const second = new ColorInputs();

    first.mand_color[0] = 255;
    first.hues.push([1, 255, 0, 0]);
    first.colors.push([255, 0, 0]);

    assert.deepEqual(second.toJSON(), DEFAULT_COLOR);
});

test('derived colors do not share mutable hue arrays', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    color.colors[0][0] = 100;

    assert.deepEqual(color.hues[0], [1, 255, 0, 0]);
});

// === JSON Serialization ===

test('ColorInputs toJSON returns all color properties', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    assert.deepEqual(color.toJSON(), {
        ...DEFAULT_COLOR,
        colors: makeColors(),
        hues: makeHues(),
        n_colors: 3,
    });
});

test('ColorInputs toJSON returns independent nested arrays', () => {
    const color = new ColorInputs({
        hues: makeHues(),
    });

    const json = color.toJSON();

    json.mand_color[0] = 255;
    json.colors[0][0] = 100;
    json.hues[0][1] = 100;

    assert.deepEqual(color.mand_color, [0, 0, 0]);
    assert.deepEqual(color.colors, makeColors());
    assert.deepEqual(color.hues, makeHues());
});

test('ColorInputs supports JSON round-trip serialization', () => {
    const original = new ColorInputs({
        n_blocks: 20,
        spacing_color_far: 2.5,
        spacing_color_near: 0.75,
        y_y_input: 0.25,
        mand_color: [12, 34, 56],
        hues: makeHues(),
    });

    const restored = new ColorInputs(
        JSON.parse(JSON.stringify(original)),
    );

    assert.deepEqual(restored.toJSON(), original.toJSON());
});

// === Hexadecimal Hue Regression Tests ===

test('ColorInputs normalizes hexadecimal hue objects', () => {
    const color = new ColorInputs({
        hues: [
            { num: 1, r: '#ff0000' },
            { num: 2, r: '#00ff00' },
            { num: 3, r: '#0000ff' },
        ],
    });

    assert.deepEqual(color.hues, makeHues());
    assert.deepEqual(color.colors, makeColors());
    assert.equal(color.n_colors, 3);
});

test('ColorInputs supports mixed numeric and hexadecimal hues', () => {
    const color = new ColorInputs({
        hues: [
            [1, 255, 0, 0],
            { num: 2, r: '#00ff00' },
            { num: 3, r: 0, g: 0, b: 255 },
        ],
    });

    assert.deepEqual(color.hues, makeHues());
});
