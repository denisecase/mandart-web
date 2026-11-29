// tests/render-worker.test.js
//
// WHAT: Verify the rendering worker's computation contract.
// REQ: Preserve inputs, image dimensions, RGBA ordering,
//      and independent buffer ownership.

import test from "node:test";
import assert from "node:assert/strict";

import {
    processRenderRequest,
} from "../workers/render-worker.js";

function makeRequest(requestId = 1) {
    return {
        requestId,
        shapeInputs: {
            image_width: 2,
            image_height: 1,
            x_center: -0.123456789012345,
        },
        colorInputs: {
            n_colors: 2,
            colors: [
                [255, 0, 0],
                [0, 255, 0],
            ],
        },
    };
}

test("worker preserves mathematical and artistic inputs", async () => {
    const request = makeRequest();

    const response = await processRenderRequest(
        request,
        async (shape, color) => {
            assert.deepEqual(shape, request.shapeInputs);
            assert.deepEqual(color, request.colorInputs);

            return {
                width: 2,
                height: 1,
                data: [255, 0, 0, 255, 0, 255, 0, 255],
            };
        }
    );

    assert.equal(response.success, true);
    assert.equal(response.requestId, request.requestId);
});

test("worker preserves dimensions and RGBA ordering", async () => {
    const data = [
        255, 0, 0, 255,
        0, 255, 0, 255,
    ];

    const response = await processRenderRequest(
        makeRequest(),
        async () => ({
            width: 2,
            height: 1,
            data,
        })
    );

    assert.equal(response.image.width, 2);
    assert.equal(response.image.height, 1);

    assert.ok(
        response.image.data instanceof Uint8ClampedArray
    );

    assert.deepEqual(
        Array.from(response.image.data),
        data
    );
});

test("worker returns an independently owned image buffer", async () => {
    const original = new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 255, 0, 255,
    ]);

    const response = await processRenderRequest(
        makeRequest(),
        async () => ({
            width: 2,
            height: 1,
            data: original,
        })
    );

    assert.notEqual(
        response.image.data.buffer,
        original.buffer
    );

    response.image.data[0] = 0;

    assert.equal(original[0], 255);
});

test("worker preserves request identity", async () => {
    const response = await processRenderRequest(
        makeRequest(42),
        async () => ({
            width: 2,
            height: 1,
            data: new Uint8Array(8),
        })
    );

    assert.equal(response.requestId, 42);
});

test("worker reports unsuccessful image generation", async () => {
    const response = await processRenderRequest(
        makeRequest(),
        async () => null
    );

    assert.equal(response.success, false);
    assert.equal(response.requestId, 1);
    assert.equal(response.error, "Image generation failed.");
});

test("worker reports image-generation exceptions", async () => {
    const response = await processRenderRequest(
        makeRequest(),
        async () => {
            throw new Error("Engine error");
        }
    );

    assert.equal(response.success, false);
    assert.equal(response.error, "Engine error");
});
