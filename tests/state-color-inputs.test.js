// ============================================================
// tests/state-color-inputs.test.js
// ============================================================
// WHAT: Verify MandArt color state management.
//
// WHY: Color changes must preserve mathematical geometry while
//      enabling independent, responsive artistic exploration.
//
// REQ: Preserve authoritative palette definitions.
// REQ: Protect internal state and notification snapshots.
// REQ: Validate updates before committing state changes.
// REQ: Notify subscribers only when color state changes.
// REQ: Do not emit shape or file-loading notifications.
// REQ: Support independent Mandelbrot interior color changes.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import ColorInputs from '../models/ColorInputs.js';
import { eventBus } from '../utils/event-bus.js';

import {
    getColorState,
    getNBlocks,
    getSpacingColorFar,
    getSpacingColorNear,
    getYYInput,
    getMandColor,
    getColors,
    getHues,
    setNBlocks,
    setSpacingColorFar,
    setSpacingColorNear,
    setYYInput,
    setMandColor,
    setHues,
    updateColorState,
    resetColorState,
    subscribeToColorState,
} from '../state/state-color-inputs.js';

// === Test Fixtures ===

function makeHues() {
    return [
        [1, 255, 0, 0],
        [2, 0, 255, 0],
        [3, 0, 0, 255],
    ];
}

function makeColorState() {
    return {
        n_blocks: 20,
        spacing_color_far: 2.5,
        spacing_color_near: 0.75,
        y_y_input: 0.25,
        mand_color: [12, 34, 56],
        hues: makeHues(),
    };
}

// WHY: The module maintains shared state.
// REQ: Each test begins with a known baseline.
beforeEach(() => {
    resetColorState();
});

// === State Access ===

test('getColorState returns model defaults', () => {
    assert.deepEqual(
        getColorState().toJSON(),
        new ColorInputs().toJSON(),
    );
});

test('getColorState returns a ColorInputs instance', () => {
    assert.ok(getColorState() instanceof ColorInputs);
});

test('getColorState returns independent instances', () => {
    const first = getColorState();
    const second = getColorState();

    assert.notEqual(first, second);
    assert.deepEqual(first, second);
});

test('color state snapshots protect nested arrays', () => {
    updateColorState(makeColorState());

    const snapshot = getColorState();

    snapshot.mand_color[0] = 255;
    snapshot.hues[0][1] = 100;
    snapshot.colors[0][0] = 100;

    assert.deepEqual(getMandColor(), [12, 34, 56]);
    assert.deepEqual(getHues(), makeHues());
    assert.deepEqual(getColors()[0], [255, 0, 0]);
});

test('scalar getters return current values', () => {
    updateColorState(makeColorState());

    assert.equal(getNBlocks(), 20);
    assert.equal(getSpacingColorFar(), 2.5);
    assert.equal(getSpacingColorNear(), 0.75);
    assert.equal(getYYInput(), 0.25);
});

test('array getters return independent copies', () => {
    updateColorState(makeColorState());

    const mandColor = getMandColor();
    const colors = getColors();
    const hues = getHues();

    mandColor[0] = 255;
    colors[0][0] = 100;
    hues[0][1] = 100;

    assert.deepEqual(getMandColor(), [12, 34, 56]);
    assert.deepEqual(getColors()[0], [255, 0, 0]);
    assert.deepEqual(getHues(), makeHues());
});

// === State Updates ===

test('updateColorState applies complete definitions', () => {
    const inputs = makeColorState();

    assert.equal(updateColorState(inputs), true);

    assert.deepEqual(
        getColorState().toJSON(),
        new ColorInputs(inputs).toJSON(),
    );
});

test('updateColorState preserves unrelated parameters', () => {
    updateColorState(makeColorState());

    updateColorState({ n_blocks: 30 });

    assert.equal(getNBlocks(), 30);
    assert.equal(getSpacingColorFar(), 2.5);
    assert.deepEqual(getHues(), makeHues());
});

test('scalar setters update the corresponding parameters', () => {
    setNBlocks(30);
    setSpacingColorFar(2.5);
    setSpacingColorNear(0.75);
    setYYInput(0.25);

    assert.equal(getNBlocks(), 30);
    assert.equal(getSpacingColorFar(), 2.5);
    assert.equal(getSpacingColorNear(), 0.75);
    assert.equal(getYYInput(), 0.25);
});

test('color updates normalize numeric HTML input strings', () => {
    assert.equal(
        updateColorState({
            n_blocks: '20',
            spacing_color_far: '2.5',
            spacing_color_near: '0.75',
            y_y_input: '0.25',
        }),
        true,
    );

    assert.equal(getNBlocks(), 20);
    assert.equal(getSpacingColorFar(), 2.5);
    assert.equal(getSpacingColorNear(), 0.75);
    assert.equal(getYYInput(), 0.25);
});

test('color updates preserve fractional precision', () => {
    updateColorState({
        spacing_color_far: 1.23456789,
        spacing_color_near: 0.123456789,
    });

    assert.equal(getSpacingColorFar(), 1.23456789);
    assert.equal(getSpacingColorNear(), 0.123456789);
});

test('color updates normalize RGB objects', () => {
    assert.equal(
        updateColorState({
            mand_color: { r: 12, g: 34, b: 56 },
        }),
        true,
    );

    assert.deepEqual(getMandColor(), [12, 34, 56]);
});

test('color updates preserve fractional RGB components', () => {
    updateColorState({
        mand_color: [12.5, 34.25, 56.75],
    });

    assert.deepEqual(
        getMandColor(),
        [12.5, 34.25, 56.75],
    );
});

test('color updates preserve independent input arrays', () => {
    const inputs = makeColorState();

    updateColorState(inputs);

    inputs.mand_color[0] = 255;
    inputs.hues[0][1] = 100;

    assert.deepEqual(getMandColor(), [12, 34, 56]);
    assert.deepEqual(getHues(), makeHues());
});

// === Mandelbrot Interior Color ===

test('setMandColor accepts RGB arrays', () => {
    assert.equal(setMandColor([12, 34, 56]), true);
    assert.deepEqual(getMandColor(), [12, 34, 56]);
});

test('setMandColor accepts RGB objects', () => {
    assert.equal(
        setMandColor({ r: 12, g: 34, b: 56 }),
        true,
    );

    assert.deepEqual(getMandColor(), [12, 34, 56]);
});

test('setMandColor accepts hexadecimal colors', () => {
    assert.equal(setMandColor('#0c2238'), true);
    assert.deepEqual(getMandColor(), [12, 34, 56]);
});

test('setMandColor rejects invalid colors', t => {
    t.mock.method(console, 'error', () => {});

    assert.equal(setMandColor('#invalid'), false);
    assert.equal(setMandColor(null), false);
    assert.equal(setMandColor([256, 0, 0]), false);

    assert.deepEqual(getMandColor(), [0, 0, 0]);
});

test('setMandColor preserves the exterior palette', () => {
    setHues(makeHues());

    setMandColor('#0c2238');

    assert.deepEqual(getHues(), makeHues());
});

// === Palette Management ===

test('setHues replaces the palette', () => {
    assert.equal(setHues(makeHues()), true);

    assert.deepEqual(getHues(), makeHues());
    assert.equal(getColorState().n_colors, 3);
});

test('setHues regenerates derived colors', () => {
    setHues(makeHues());

    assert.deepEqual(getColors(), [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
    ]);
});

test('setHues respects hue numbering', () => {
    setHues([
        [3, 0, 0, 255],
        [1, 255, 0, 0],
        [2, 0, 255, 0],
    ]);

    assert.deepEqual(getHues(), makeHues());
});

test('setHues supports palette reordering', () => {
    setHues(makeHues());

    setHues([
        [1, 0, 0, 255],
        [2, 255, 0, 0],
        [3, 0, 255, 0],
    ]);

    assert.deepEqual(getColors(), [
        [0, 0, 255],
        [255, 0, 0],
        [0, 255, 0],
    ]);
});

test('setHues supports a single hue', () => {
    assert.equal(setHues([[1, 12, 34, 56]]), true);

    assert.deepEqual(getColors(), [[12, 34, 56]]);
    assert.equal(getColorState().n_colors, 1);
});

test('color state supports an empty palette', () => {
    // OBS: Empty application state is valid.
    // REQ: Do not submit an empty palette to the engine.
    setHues(makeHues());
    setHues([]);

    assert.deepEqual(getHues(), []);
    assert.deepEqual(getColors(), []);
    assert.equal(getColorState().n_colors, 0);
});

test('color state derives palette properties from hues', () => {
    updateColorState({
        hues: makeHues(),
        colors: [[100, 100, 100]],
        n_colors: 100,
    });

    assert.equal(getColorState().n_colors, 3);
    assert.deepEqual(getColors()[0], [255, 0, 0]);
});

// === Validation ===

test('color state rejects invalid update objects', t => {
    t.mock.method(console, 'error', () => {});

    for (const value of [null, undefined, 42, true, '', []]) {
        assert.equal(updateColorState(value), false);
    }
});

test('color state rejects unknown parameters', t => {
    t.mock.method(console, 'error', () => {});

    assert.equal(updateColorState({ n_bloks: 20 }), false);
});

test('color state rejects invalid scalar values', t => {
    t.mock.method(console, 'error', () => {});

    const invalid = [
        { n_blocks: 0 },
        { n_blocks: -1 },
        { n_blocks: 1.5 },
        { n_blocks: 4_294_967_296 },
        { n_blocks: null },
        { n_blocks: true },
        { n_blocks: '' },
        { spacing_color_far: 0 },
        { spacing_color_far: Infinity },
        { spacing_color_near: -1 },
        { spacing_color_near: NaN },
        { y_y_input: -0.1 },
        { y_y_input: 1.1 },
    ];

    for (const update of invalid) {
        assert.equal(updateColorState(update), false);
    }
});

test('color state accepts Y-Y adjustment endpoints', () => {
    assert.equal(updateColorState({ y_y_input: 0 }), true);
    assert.equal(getYYInput(), 0);

    assert.equal(updateColorState({ y_y_input: 1 }), true);
    assert.equal(getYYInput(), 1);
});

test('color state rejects invalid RGB values', t => {
    t.mock.method(console, 'error', () => {});

    for (const rgb of [
        [],
        [1, 2],
        [1, 2, 3, 4],
        [-1, 0, 0],
        [256, 0, 0],
        [NaN, 0, 0],
        ['255', 0, 0],
        null,
    ]) {
        assert.equal(
            updateColorState({ mand_color: rgb }),
            false,
        );
    }
});

test('color state rejects invalid hue definitions', t => {
    t.mock.method(console, 'error', () => {});

    for (const hues of [
        null,
        {},
        [null],
        [[1, -1, 0, 0]],
        [[1, 256, 0, 0]],
        [[1, NaN, 0, 0]],
        [[1, 255, 0]],
    ]) {
        assert.equal(updateColorState({ hues }), false);
    }
});

test('invalid color updates are rejected atomically', t => {
    t.mock.method(console, 'error', () => {});

    const original = getColorState().toJSON();

    assert.equal(
        updateColorState({
            n_blocks: 30,
            mand_color: [256, 0, 0],
        }),
        false,
    );

    assert.deepEqual(getColorState().toJSON(), original);
});

// === Notifications ===

test('color state changes notify subscribers', t => {
    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    updateColorState({ n_blocks: 20 });

    assert.equal(calls, 1);
});

test('color notifications contain updated state', t => {
    let received;

    t.after(subscribeToColorState(color => {
        received = color;
    }));

    updateColorState(makeColorState());

    assert.ok(received instanceof ColorInputs);

    assert.deepEqual(
        received.toJSON(),
        getColorState().toJSON(),
    );
});

test('unchanged color updates do not notify subscribers', t => {
    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    assert.equal(updateColorState({ n_blocks: 10 }), true);
    assert.equal(updateColorState({ n_blocks: '10' }), true);
    assert.equal(updateColorState({}), true);

    assert.equal(calls, 0);
});

test('identical palettes do not notify subscribers', t => {
    setHues(makeHues());

    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    setHues(makeHues());

    assert.equal(calls, 0);
});

test('palette reordering notifies subscribers', t => {
    setHues(makeHues());

    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    setHues([
        [1, 0, 0, 255],
        [2, 255, 0, 0],
        [3, 0, 255, 0],
    ]);

    assert.equal(calls, 1);
});

test('invalid updates do not notify subscribers', t => {
    t.mock.method(console, 'error', () => {});

    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    updateColorState({ n_blocks: -1 });

    assert.equal(calls, 0);
});

test('color subscribers receive independent nested snapshots', t => {
    let received;

    t.after(subscribeToColorState(color => {
        color.hues[0][1] = 100;
        color.colors[0][0] = 100;
        color.mand_color[0] = 255;
    }));

    t.after(subscribeToColorState(color => {
        received = color;
    }));

    updateColorState(makeColorState());

    assert.deepEqual(received.hues, makeHues());
    assert.deepEqual(received.colors[0], [255, 0, 0]);
    assert.deepEqual(received.mand_color, [12, 34, 56]);

    assert.deepEqual(getHues(), makeHues());
});

test('shared color event payload is deeply frozen', t => {
    let received;

    t.after(eventBus.subscribe(
        'color-state-changed',
        color => {
            received = color;
        },
    ));

    updateColorState(makeColorState());

    assert.ok(Object.isFrozen(received));
    assert.ok(Object.isFrozen(received.mand_color));
    assert.ok(Object.isFrozen(received.hues));
    assert.ok(Object.isFrozen(received.hues[0]));
    assert.ok(Object.isFrozen(received.colors));
    assert.ok(Object.isFrozen(received.colors[0]));
});

test('color subscriptions can be removed', t => {
    let calls = 0;

    const unsubscribe = subscribeToColorState(() => calls++);

    t.after(unsubscribe);

    updateColorState({ n_blocks: 20 });

    unsubscribe();

    updateColorState({ n_blocks: 30 });

    assert.equal(calls, 1);
});

test('color subscriptions reject invalid callbacks', () => {
    assert.throws(
        () => subscribeToColorState(null),
        TypeError,
    );
});

test('color changes do not emit unrelated events', t => {
    const events = [];

    for (const name of [
        'shape-state-changed',
        'shape-updated',
        'file-json-fetched',
        'file-clean',
        'force-render-canvas',
    ]) {
        t.after(eventBus.subscribe(
            name,
            () => events.push(name),
        ));
    }

    updateColorState(makeColorState());

    assert.deepEqual(events, []);
});

test('legacy payload-free notifications remain supported', t => {
    let received;

    t.after(subscribeToColorState(color => {
        received = color;
    }));

    eventBus.emit('color-state-changed');

    assert.deepEqual(
        received.toJSON(),
        getColorState().toJSON(),
    );
});

// === Reset ===

test('resetColorState restores model defaults', () => {
    updateColorState(makeColorState());

    resetColorState();

    assert.deepEqual(
        getColorState().toJSON(),
        new ColorInputs().toJSON(),
    );
});

test('resetColorState notifies subscribers when state changes', t => {
    updateColorState(makeColorState());

    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    resetColorState();

    assert.equal(calls, 1);
});

test('resetting default color state does not notify subscribers', t => {
    let calls = 0;

    t.after(subscribeToColorState(() => calls++));

    resetColorState();

    assert.equal(calls, 0);
});
