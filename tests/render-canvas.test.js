// ============================================================
// tests/render-canvas.test.js
// ============================================================
// WHAT: Verify the MandArt canvas rendering pipeline.
//
// WHY: Mathematical artwork must preserve its dimensions,
//      orientation, pixel ordering, and artistic colors.
//
// REQ: Prevent empty palettes from reaching the engine.
// REQ: Preserve non-square image dimensions.
// REQ: Preserve row-major RGBA pixel ordering.
// REQ: Reject invalid image representations.
// REQ: Draw each accepted image exactly once.
// REQ: Prevent older requests from overwriting newer artwork.
// REQ: Report success only after drawing completes.
//
// RUN: npm test
// ============================================================

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
    renderCanvas,
} from "../render/render-canvas.js";

import {
    updateShapeState,
    resetShapeState,
} from "../state/state-shape-inputs.js";

import {
    updateColorState,
    resetColorState,
} from "../state/state-color-inputs.js";

// === Test Fixtures ===

function makeShapeInputs() {
    return {
        image_width: 3,
        image_height: 2,
        scale: 100,
    };
}

function makeColorInputs() {
    return {
        n_blocks: 20,
        mand_color: [12, 34, 56],
        hues: [
            [1, 255, 0, 0],
            [2, 0, 255, 0],
            [3, 0, 0, 255],
        ],
    };
}

function makeImageData() {
    // WHY: Six distinguishable pixels in a non-square image
    //      reveal transposition and channel-order defects.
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
 * Create simulated rendering dependencies.
 *
 * WHY: Exercise real rendering orchestration without
 *      requiring WASM, a browser, or a DOM library.
 */
function makeRenderHarness() {
    const generatedInputs = [];
    const dimensions = [];
    const draws = [];
    const frames = [];
    const operations = [];

    const canvas = {
        setCanvasDimensions(width, height) {
            dimensions.push({ width, height });
            operations.push("resize");
        },

        renderCanvas(imageData) {
            draws.push(imageData);
            operations.push("draw");
        },
    };

    const dependencies = {
        getElement(key) {
            return key === "canvas" ? {} : null;
        },

        initializeCanvas() {
            return canvas;
        },

        async generateImage(shape, color) {
            generatedInputs.push({ shape, color });
            operations.push("generate");

            return makeImageData();
        },

        createImageData(data, width, height) {
            return {
                data,
                width,
                height,
            };
        },

        scheduleFrame(callback) {
            callback();
        },
    };

    /**
     * Delay drawing until the test explicitly executes a frame.
     */
    function deferFrames() {
        dependencies.scheduleFrame = (callback) => {
            frames.push(callback);
        };
    }

    /**
     * Execute the next scheduled animation frame.
     */
    function runNextFrame() {
        assert.ok(
            frames.length > 0,
            "Expected a scheduled animation frame",
        );

        frames.shift()();
    }

    return {
        canvas,
        dependencies,
        generatedInputs,
        dimensions,
        draws,
        frames,
        operations,
        deferFrames,
        runNextFrame,
    };
}

// WHY: Shape and color state are shared module singletons.
// REQ: Each test begins with known renderable inputs.
beforeEach(() => {
    resetShapeState();
    resetColorState();

    updateShapeState(makeShapeInputs());
    updateColorState(makeColorInputs());
});

// === Successful Rendering ===

test("renderCanvas successfully generates and draws an image", async () => {
    const harness = makeRenderHarness();

    assert.equal(
        await renderCanvas(harness.dependencies),
        true,
    );

    assert.equal(harness.generatedInputs.length, 1);
    assert.equal(harness.draws.length, 1);
});

test("renderCanvas passes current mathematical shape inputs", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    const { shape } = harness.generatedInputs[0];

    assert.equal(shape.image_width, 3);
    assert.equal(shape.image_height, 2);
    assert.equal(shape.scale, 100);
});

test("renderCanvas passes current artistic color inputs", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    const { color } = harness.generatedInputs[0];

    assert.equal(color.n_blocks, 20);
    assert.equal(color.n_colors, 3);

    assert.deepEqual(
        color.mand_color,
        [12, 34, 56],
    );

    assert.deepEqual(color.colors, [
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
    ]);
});

test("renderCanvas preserves non-square image dimensions", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    assert.deepEqual(harness.dimensions, [
        {
            width: 3,
            height: 2,
        },
    ]);

    assert.equal(harness.draws[0].width, 3);
    assert.equal(harness.draws[0].height, 2);
});

test("renderCanvas preserves portrait image dimensions", async () => {
    const harness = makeRenderHarness();

    updateShapeState({
        image_width: 2,
        image_height: 3,
    });

    harness.dependencies.generateImage = async () => ({
        width: 2,
        height: 3,
        data: new Uint8Array(24),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        true,
    );

    assert.deepEqual(harness.dimensions, [
        {
            width: 2,
            height: 3,
        },
    ]);
});

test("renderCanvas preserves row-major RGBA component ordering", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    assert.deepEqual(
        Array.from(harness.draws[0].data),
        Array.from(makeImageData().data),
    );
});

test("renderCanvas preserves individual pixel positions", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    const { data, width } = harness.draws[0];

    function getPixel(x, y) {
        const index = (y * width + x) * 4;

        return Array.from(
            data.slice(index, index + 4),
        );
    }

    assert.deepEqual(getPixel(0, 0), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(1, 0), [0, 255, 0, 255]);
    assert.deepEqual(getPixel(2, 0), [0, 0, 255, 255]);

    assert.deepEqual(getPixel(0, 1), [0, 255, 255, 255]);
    assert.deepEqual(getPixel(1, 1), [255, 0, 255, 255]);
    assert.deepEqual(getPixel(2, 1), [255, 255, 0, 255]);
});

test("renderCanvas converts image data to Uint8ClampedArray", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    assert.ok(
        harness.draws[0].data instanceof Uint8ClampedArray,
    );
});

test("renderCanvas accepts ordinary RGBA arrays", async () => {
    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        ...makeImageData(),
        data: Array.from(makeImageData().data),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        true,
    );

    assert.deepEqual(
        Array.from(harness.draws[0].data),
        Array.from(makeImageData().data),
    );
});

test("renderCanvas preserves alpha channel values", async () => {
    const harness = makeRenderHarness();

    const image = makeImageData();

    image.data[3] = 0;
    image.data[7] = 128;

    harness.dependencies.generateImage = async () => image;

    await renderCanvas(harness.dependencies);

    assert.equal(harness.draws[0].data[3], 0);
    assert.equal(harness.draws[0].data[7], 128);
});

test("renderCanvas copies the supplied image buffer", async () => {
    const harness = makeRenderHarness();

    const image = makeImageData();

    harness.dependencies.generateImage = async () => image;

    await renderCanvas(harness.dependencies);

    image.data[0] = 100;

    assert.equal(harness.draws[0].data[0], 255);
});

test("renderCanvas resizes the canvas before drawing", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    assert.deepEqual(harness.operations, [
        "generate",
        "resize",
        "draw",
    ]);
});

test("renderCanvas draws each accepted image exactly once", async () => {
    const harness = makeRenderHarness();

    await renderCanvas(harness.dependencies);

    assert.equal(harness.dimensions.length, 1);
    assert.equal(harness.draws.length, 1);
});

// === Render Readiness ===

test("renderCanvas does not generate images for empty palettes", async () => {
    const harness = makeRenderHarness();

    updateColorState({
        hues: [],
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.generatedInputs.length, 0);
    assert.equal(harness.draws.length, 0);
    assert.equal(harness.dimensions.length, 0);
});

test("renderCanvas does not initialize canvas for empty palettes", async () => {
    const harness = makeRenderHarness();

    let initializations = 0;

    harness.dependencies.initializeCanvas = () => {
        initializations++;
        return harness.canvas;
    };

    updateColorState({
        hues: [],
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(initializations, 0);
});

test("renderCanvas supports a single-color palette", async () => {
    const harness = makeRenderHarness();

    updateColorState({
        hues: [
            [1, 100, 120, 140],
        ],
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        true,
    );

    assert.equal(
        harness.generatedInputs[0].color.n_colors,
        1,
    );
});

test("renderCanvas can render after restoring an empty palette", async () => {
    const harness = makeRenderHarness();

    updateColorState({
        hues: [],
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    updateColorState(makeColorInputs());

    assert.equal(
        await renderCanvas(harness.dependencies),
        true,
    );

    assert.equal(harness.generatedInputs.length, 1);
    assert.equal(harness.draws.length, 1);
});

test("renderCanvas rejects a missing canvas element", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.getElement = () => null;

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.generatedInputs.length, 0);
    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects failed canvas initialization", async () => {
    const harness = makeRenderHarness();

    harness.dependencies.initializeCanvas = () => null;

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.generatedInputs.length, 0);
    assert.equal(harness.draws.length, 0);
});

// === Invalid Engine Responses ===

test("renderCanvas rejects missing image data", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    for (const value of [null, undefined]) {
        harness.dependencies.generateImage = async () => value;

        assert.equal(
            await renderCanvas(harness.dependencies),
            false,
        );
    }

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects nonobject image responses", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    for (const value of [42, true, "image"]) {
        harness.dependencies.generateImage = async () => value;

        assert.equal(
            await renderCanvas(harness.dependencies),
            false,
        );
    }

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects swapped image dimensions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        ...makeImageData(),
        width: 2,
        height: 3,
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
    assert.equal(harness.dimensions.length, 0);
});

test("renderCanvas rejects incorrect image width", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        width: 4,
        height: 2,
        data: new Uint8Array(32),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects incorrect image height", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        width: 3,
        height: 4,
        data: new Uint8Array(48),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects invalid numerical dimensions", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    for (const width of [
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        "3",
    ]) {
        harness.dependencies.generateImage = async () => ({
            ...makeImageData(),
            width,
        });

        assert.equal(
            await renderCanvas(harness.dependencies),
            false,
        );
    }

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects missing pixel buffers", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        width: 3,
        height: 2,
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects invalid pixel buffer representations", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    for (const data of [
        null,
        "pixel data",
        {},
        { length: 24 },
        new ArrayBuffer(24),
    ]) {
        harness.dependencies.generateImage = async () => ({
            width: 3,
            height: 2,
            data,
        });

        assert.equal(
            await renderCanvas(harness.dependencies),
            false,
        );
    }

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects incomplete RGBA buffers", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        width: 3,
        height: 2,
        data: new Uint8Array(23),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects oversized RGBA buffers", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => ({
        width: 3,
        height: 2,
        data: new Uint8Array(25),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas rejects RGB buffers without alpha components", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    // Six pixels with three components instead of four.
    harness.dependencies.generateImage = async () => ({
        width: 3,
        height: 2,
        data: new Uint8Array(18),
    });

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

// === Error Handling ===

test("renderCanvas reports image generation failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.generateImage = async () => {
        throw new Error("Engine failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas reports canvas initialization errors", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.initializeCanvas = () => {
        throw new Error("Canvas initialization failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.generatedInputs.length, 0);
});

test("renderCanvas reports ImageData construction failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.createImageData = () => {
        throw new Error("ImageData failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas reports frame scheduling failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.dependencies.scheduleFrame = () => {
        throw new Error("Frame scheduling failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas reports canvas resizing failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.canvas.setCanvasDimensions = () => {
        throw new Error("Canvas resizing failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );

    assert.equal(harness.draws.length, 0);
});

test("renderCanvas reports drawing failures", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.canvas.renderCanvas = () => {
        throw new Error("Canvas drawing failure");
    };

    assert.equal(
        await renderCanvas(harness.dependencies),
        false,
    );
});

test("renderCanvas can recover after an unsuccessful request", async (t) => {
    t.mock.method(console, "error", () => {});

    const failed = makeRenderHarness();
    const successful = makeRenderHarness();

    failed.dependencies.generateImage = async () => null;

    assert.equal(
        await renderCanvas(failed.dependencies),
        false,
    );

    assert.equal(
        await renderCanvas(successful.dependencies),
        true,
    );

    assert.equal(successful.draws.length, 1);
});

// === Drawing Completion ===

test("renderCanvas waits until the animation frame completes", async () => {
    const harness = makeRenderHarness();

    harness.deferFrames();

    let completed = false;

    const request = renderCanvas(harness.dependencies);

    const completion = request.then((result) => {
        completed = true;
        return result;
    });

    // WHY: Allow image generation to complete and queue drawing.
    await Promise.resolve();

    assert.equal(harness.frames.length, 1);
    assert.equal(completed, false);
    assert.equal(harness.draws.length, 0);

    harness.runNextFrame();

    assert.equal(await completion, true);
    assert.equal(completed, true);
    assert.equal(harness.draws.length, 1);
});

test("renderCanvas reports failures inside deferred animation frames", async (t) => {
    t.mock.method(console, "error", () => {});

    const harness = makeRenderHarness();

    harness.deferFrames();

    harness.canvas.renderCanvas = () => {
        throw new Error("Deferred drawing failure");
    };

    const request = renderCanvas(harness.dependencies);

    await Promise.resolve();

    harness.runNextFrame();

    assert.equal(await request, false);
});

// === Asynchronous Request Ordering ===

test("older image generation cannot overwrite a newer render", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    const deferred = makeDeferred();

    first.dependencies.generateImage = () => deferred.promise;

    const firstRequest = renderCanvas(first.dependencies);

    updateColorState({
        mand_color: [100, 120, 140],
    });

    const secondRequest = renderCanvas(second.dependencies);

    assert.equal(await secondRequest, true);

    deferred.resolve(makeImageData());

    assert.equal(await firstRequest, false);

    assert.equal(first.draws.length, 0);
    assert.equal(second.draws.length, 1);
});

test("superseded image generation does not resize the canvas", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    const deferred = makeDeferred();

    first.dependencies.generateImage = () => deferred.promise;

    const firstRequest = renderCanvas(first.dependencies);

    await renderCanvas(second.dependencies);

    deferred.resolve(makeImageData());

    assert.equal(await firstRequest, false);
    assert.equal(first.dimensions.length, 0);
});

test("older queued animation frames cannot overwrite newer artwork", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    first.deferFrames();

    const firstRequest = renderCanvas(first.dependencies);

    await Promise.resolve();

    assert.equal(first.frames.length, 1);

    assert.equal(
        await renderCanvas(second.dependencies),
        true,
    );

    first.runNextFrame();

    assert.equal(await firstRequest, false);
    assert.equal(first.draws.length, 0);
    assert.equal(second.draws.length, 1);
});

test("superseded animation frames do not resize the canvas", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    first.deferFrames();

    const firstRequest = renderCanvas(first.dependencies);

    await Promise.resolve();

    await renderCanvas(second.dependencies);

    first.runNextFrame();

    assert.equal(await firstRequest, false);
    assert.equal(first.dimensions.length, 0);
});

test("clearing the palette invalidates pending image generation", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    const deferred = makeDeferred();

    first.dependencies.generateImage = () => deferred.promise;

    const firstRequest = renderCanvas(first.dependencies);

    updateColorState({
        hues: [],
    });

    assert.equal(
        await renderCanvas(second.dependencies),
        false,
    );

    deferred.resolve(makeImageData());

    assert.equal(await firstRequest, false);
    assert.equal(first.draws.length, 0);
    assert.equal(second.generatedInputs.length, 0);
});

test("clearing the palette invalidates queued animation frames", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();

    first.deferFrames();

    const firstRequest = renderCanvas(first.dependencies);

    await Promise.resolve();

    updateColorState({
        hues: [],
    });

    assert.equal(
        await renderCanvas(second.dependencies),
        false,
    );

    first.runNextFrame();

    assert.equal(await firstRequest, false);
    assert.equal(first.draws.length, 0);
    assert.equal(first.dimensions.length, 0);
});

test("renderCanvas preserves input snapshots during asynchronous generation", async () => {
    const harness = makeRenderHarness();

    const deferred = makeDeferred();

    let capturedShape;
    let capturedColor;

    harness.dependencies.generateImage = (shape, color) => {
        capturedShape = shape;
        capturedColor = color;

        return deferred.promise;
    };

    const request = renderCanvas(harness.dependencies);

    updateShapeState({
        scale: 200,
    });

    updateColorState({
        mand_color: [100, 120, 140],
    });

    assert.equal(capturedShape.scale, 100);

    assert.deepEqual(
        capturedColor.mand_color,
        [12, 34, 56],
    );

    deferred.resolve(makeImageData());

    assert.equal(await request, true);
});

test("only the newest of three overlapping requests may draw", async () => {
    const first = makeRenderHarness();
    const second = makeRenderHarness();
    const third = makeRenderHarness();

    const deferredFirst = makeDeferred();
    const deferredSecond = makeDeferred();

    first.dependencies.generateImage =
        () => deferredFirst.promise;

    second.dependencies.generateImage =
        () => deferredSecond.promise;

    const firstRequest = renderCanvas(first.dependencies);
    const secondRequest = renderCanvas(second.dependencies);
    const thirdRequest = renderCanvas(third.dependencies);

    assert.equal(await thirdRequest, true);

    deferredSecond.resolve(makeImageData());
    deferredFirst.resolve(makeImageData());

    assert.equal(await secondRequest, false);
    assert.equal(await firstRequest, false);

    assert.equal(first.draws.length, 0);
    assert.equal(second.draws.length, 0);
    assert.equal(third.draws.length, 1);
});
