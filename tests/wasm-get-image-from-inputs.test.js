// ============================================================
// tests/wasm-get-image-from-inputs.test.js
// ============================================================
// WHAT: Verify the MandArt WASM image generation service.
//
// WHY: The service connects validated mathematical and artistic
//      inputs to the compiled Rust engine.
//
// REQ: Use the initialized WASM module when available.
// REQ: Initialize WASM when necessary.
// REQ: Preserve mathematical and artistic input values.
// REQ: Prevent empty palettes from reaching the engine.
// REQ: Preserve image dimensions and RGBA pixel ordering.
// REQ: Reject invalid engine responses.
// REQ: Handle engine and initialization failures.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import ShapeInputs from "../models/ShapeInputs.js";
import ColorInputs from "../models/ColorInputs.js";

import {
    getImageFromInputs,
} from "../services/wasm-get-image-from-inputs.js";

// === Test Fixtures ===

function makeShapeInputs() {
    return new ShapeInputs({
        image_width: 3,
        image_height: 2,
        iterations_max: 1000,
        scale: 100,
        theta: -30,
    });
}

function makeColorInputs() {
    return new ColorInputs({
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
    });
}

function makeImage() {
    // WHY: Distinguishable pixels expose dimension,
    //      orientation, and component-order defects.
    //
    // Row 0: red, green, blue.
    // Row 1: cyan, magenta, yellow.
    return {
        width: 3,
        height: 2,
        data: new Uint8Array([
            255,   0,   0, 255,
              0, 255,   0, 255,
              0,   0, 255, 255,
              0, 255, 255, 255,
            255,   0, 255, 255,
            255, 255,   0, 255,
        ]),
    };
}

/**
 * Create a manually controlled asynchronous operation.
 */
function makeDeferred() {
    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return {
        promise,
        resolve,
        reject,
    };
}

/**
 * Create a simulated WASM service environment.
 *
 * WHY: Exercise the actual JavaScript service without
 *      loading the compiled mathematical engine.
 */
function makeHarness() {
    const calls = {
        getModule: 0,
        initialize: 0,
        generate: 0,
        inputs: [],
    };

    const image = makeImage();

    const module = {
        api_get_image_from_inputs(shape, color) {
            calls.generate++;
            calls.inputs.push({ shape, color });

            return image;
        },
    };

    const dependencies = {
        getModule() {
            calls.getModule++;
            return module;
        },

        async initialize() {
            calls.initialize++;
            return module;
        },
    };

    return {
        calls,
        image,
        module,
        dependencies,
    };
}

// === Successful Image Generation ===

test("image service generates an image from valid inputs", async () => {
    const harness = makeHarness();

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(result, harness.image);
    assert.equal(harness.calls.generate, 1);
});

test("image service transmits complete mathematical shape inputs", async () => {
    const harness = makeHarness();
    const shape = makeShapeInputs();

    await getImageFromInputs(
        shape,
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(
        harness.calls.inputs[0].shape,
        shape,
    );
});

test("image service transmits complete artistic color inputs", async () => {
    const harness = makeHarness();
    const color = makeColorInputs();

    await getImageFromInputs(
        makeShapeInputs(),
        color,
        harness.dependencies,
    );

    assert.deepEqual(
        harness.calls.inputs[0].color,
        color,
    );
});

test("image service preserves negative rotation values", async () => {
    const harness = makeHarness();
    const shape = makeShapeInputs();

    shape.theta = -30;

    await getImageFromInputs(
        shape,
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(
        harness.calls.inputs[0].shape.theta,
        -30,
    );
});

test("image service preserves exact coordinate precision", async () => {
    const harness = makeHarness();
    const shape = makeShapeInputs();

    shape.scale = 1 + Number.EPSILON;

    await getImageFromInputs(
        shape,
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(
        harness.calls.inputs[0].shape.scale,
        1 + Number.EPSILON,
    );
});

test("image service preserves ordered palette values", async () => {
    const harness = makeHarness();

    const color = new ColorInputs({
        hues: [
            [1, 0, 0, 255],
            [2, 255, 0, 0],
            [3, 0, 255, 0],
        ],
    });

    await getImageFromInputs(
        makeShapeInputs(),
        color,
        harness.dependencies,
    );

    assert.deepEqual(
        harness.calls.inputs[0].color.colors,
        [
            [0, 0, 255],
            [255, 0, 0],
            [0, 255, 0],
        ],
    );
});

test("image service preserves Mandelbrot interior color", async () => {
    const harness = makeHarness();

    await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(
        harness.calls.inputs[0].color.mand_color,
        [12, 34, 56],
    );
});

test("image service does not modify supplied inputs", async () => {
    const harness = makeHarness();

    const shape = makeShapeInputs();
    const color = makeColorInputs();

    const originalShape = shape.toJSON();
    const originalColor = color.toJSON();

    await getImageFromInputs(
        shape,
        color,
        harness.dependencies,
    );

    assert.deepEqual(shape.toJSON(), originalShape);
    assert.deepEqual(color.toJSON(), originalColor);
});

// === WASM Module Readiness ===

test("image service reuses an initialized WASM module", async () => {
    const harness = makeHarness();

    await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(harness.calls.getModule, 1);
    assert.equal(harness.calls.initialize, 0);
    assert.equal(harness.calls.generate, 1);
});

test("image service initializes WASM when unavailable", async () => {
    const harness = makeHarness();

    harness.dependencies.getModule = () => null;

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(harness.calls.initialize, 1);
    assert.equal(harness.calls.generate, 1);
    assert.deepEqual(result, harness.image);
});

test("image service waits for WASM initialization", async () => {
    const harness = makeHarness();
    const deferred = makeDeferred();

    harness.dependencies.getModule = () => null;
    harness.dependencies.initialize = () => deferred.promise;

    const request = getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(harness.calls.generate, 0);

    deferred.resolve(harness.module);

    const result = await request;

    assert.equal(harness.calls.generate, 1);
    assert.deepEqual(result, harness.image);
});

test("image service rejects unsuccessful WASM initialization", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => null;
    harness.dependencies.initialize = async () => null;

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service rejects modules without the required image API", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => ({});

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

test("image service rejects a nonfunction image API", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => ({
        api_get_image_from_inputs: "invalid",
    });

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

// === Input Readiness ===

test("image service rejects missing mathematical inputs", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    assert.equal(
        await getImageFromInputs(
            null,
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service rejects missing artistic inputs", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            null,
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service does not submit empty palettes to WASM", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    const color = new ColorInputs({
        hues: [],
    });

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            color,
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service does not initialize WASM for empty palettes", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => null;

    const color = new ColorInputs({
        hues: [],
    });

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            color,
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.initialize, 0);
    assert.equal(harness.calls.generate, 0);
});

test("image service supports single-color palettes", async () => {
    const harness = makeHarness();

    const color = new ColorInputs({
        hues: [
            [1, 100, 120, 140],
        ],
    });

    const result = await getImageFromInputs(
        makeShapeInputs(),
        color,
        harness.dependencies,
    );

    assert.deepEqual(result, harness.image);

    assert.equal(
        harness.calls.inputs[0].color.n_colors,
        1,
    );
});

test("image service rejects inconsistent palette counts", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();
    const color = makeColorInputs();

    color.n_colors = 100;

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            color,
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service rejects invalid palette counts", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const count of [
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        "3",
    ]) {
        const color = makeColorInputs();

        color.n_colors = count;

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                color,
                harness.dependencies,
            ),
            null,
        );
    }

    assert.equal(harness.calls.generate, 0);
});

test("image service rejects missing or invalid color arrays", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const colors of [
        null,
        undefined,
        {},
        [],
        "invalid",
    ]) {
        const color = makeColorInputs();

        color.colors = colors;

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                color,
                harness.dependencies,
            ),
            null,
        );
    }

    assert.equal(harness.calls.generate, 0);
});

// === Image Representation ===

test("image service preserves non-square image dimensions", async () => {
    const harness = makeHarness();

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(result.width, 3);
    assert.equal(result.height, 2);
});

test("image service preserves row-major RGBA ordering", async () => {
    const harness = makeHarness();

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(
        Array.from(result.data),
        Array.from(makeImage().data),
    );
});

test("image service preserves image buffer representation", async () => {
    const harness = makeHarness();

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.ok(result.data instanceof Uint8Array);
    assert.equal(result.data.length, 24);
});

test("image service preserves alpha channel values", async () => {
    const harness = makeHarness();

    harness.image.data[3] = 0;
    harness.image.data[7] = 128;

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.equal(result.data[3], 0);
    assert.equal(result.data[7], 128);
});

test("image service supports ordinary RGBA arrays", async () => {
    const harness = makeHarness();

    harness.module.api_get_image_from_inputs = () => ({
        ...makeImage(),
        data: Array.from(makeImage().data),
    });

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.ok(Array.isArray(result.data));

    assert.deepEqual(
        result.data,
        Array.from(makeImage().data),
    );
});

// === Invalid Engine Responses ===

test("image service rejects missing engine responses", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const value of [null, undefined]) {
        harness.module.api_get_image_from_inputs = () => value;

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

test("image service rejects nonobject engine responses", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const value of [42, true, "image"]) {
        harness.module.api_get_image_from_inputs = () => value;

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

test("image service rejects missing image properties", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const value of [
        {},
        { width: 3, height: 2 },
        { data: new Uint8Array(24) },
    ]) {
        harness.module.api_get_image_from_inputs = () => value;

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

test("image service rejects swapped image dimensions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.module.api_get_image_from_inputs = () => ({
        ...makeImage(),
        width: 2,
        height: 3,
    });

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

test("image service rejects invalid numerical dimensions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const width of [
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        "3",
    ]) {
        harness.module.api_get_image_from_inputs = () => ({
            ...makeImage(),
            width,
        });

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

test("image service rejects incorrect RGBA component counts", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const length of [0, 18, 23, 25]) {
        harness.module.api_get_image_from_inputs = () => ({
            width: 3,
            height: 2,
            data: new Uint8Array(length),
        });

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

test("image service rejects invalid image buffer representations", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    for (const data of [
        null,
        "invalid",
        {},
        { length: 24 },
        new ArrayBuffer(24),
    ]) {
        harness.module.api_get_image_from_inputs = () => ({
            width: 3,
            height: 2,
            data,
        });

        assert.equal(
            await getImageFromInputs(
                makeShapeInputs(),
                makeColorInputs(),
                harness.dependencies,
            ),
            null,
        );
    }
});

// === Asynchronous Engine Operations ===

test("image service supports asynchronous engine responses", async () => {
    const harness = makeHarness();

    harness.module.api_get_image_from_inputs = async () =>
        harness.image;

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(result, harness.image);
});

test("image service waits for asynchronous image generation", async () => {
    const harness = makeHarness();
    const deferred = makeDeferred();

    harness.module.api_get_image_from_inputs = () =>
        deferred.promise;

    let completed = false;

    const request = getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    const completion = request.then((result) => {
        completed = true;
        return result;
    });

    await Promise.resolve();

    assert.equal(completed, false);

    deferred.resolve(harness.image);

    assert.deepEqual(await completion, harness.image);
    assert.equal(completed, true);
});

// === Error Handling ===

test("image service handles synchronous engine failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.module.api_get_image_from_inputs = () => {
        throw new Error("Engine failure");
    };

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

test("image service handles asynchronous engine failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.module.api_get_image_from_inputs = async () => {
        throw new Error("Asynchronous engine failure");
    };

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

test("image service handles initialization exceptions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => null;

    harness.dependencies.initialize = async () => {
        throw new Error("Initialization failure");
    };

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );

    assert.equal(harness.calls.generate, 0);
});

test("image service handles module access exceptions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    harness.dependencies.getModule = () => {
        throw new Error("Module access failure");
    };

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );
});

test("image service can recover after an unsuccessful request", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeHarness();

    const originalApi =
        harness.module.api_get_image_from_inputs;

    harness.module.api_get_image_from_inputs = () => {
        throw new Error("Engine failure");
    };

    assert.equal(
        await getImageFromInputs(
            makeShapeInputs(),
            makeColorInputs(),
            harness.dependencies,
        ),
        null,
    );

    harness.module.api_get_image_from_inputs = originalApi;

    const result = await getImageFromInputs(
        makeShapeInputs(),
        makeColorInputs(),
        harness.dependencies,
    );

    assert.deepEqual(result, harness.image);
});
