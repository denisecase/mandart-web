// workers/render-worker.js
//
// WHAT: Execute MandArt image generation in a dedicated Web Worker.
// WHY: Keep expensive mathematical computation off the browser main
//      thread so navigation and artistic controls remain responsive.
//
// Contract:
// - Reuse the existing WASM image-generation service.
// - Retain one WASM instance across rendering requests.
// - Preserve mathematical precision and palette ordering.
// - Preserve image dimensions and row-major RGBA ordering.
// - Transfer independently owned image buffers to the main thread.
// - Return a failure response when image generation fails.
//
// REQ: Do not transfer or detach WASM-owned linear memory.
// REF: https://github.com/denisecase/mandart-engine-rust/blob/main/ARCH.md

import {
    getImageFromInputs,
} from "../services/wasm-get-image-from-inputs.js";

/**
 * Process one rendering request.
 *
 * @param {Object} request - Rendering request.
 * @param {Function} generateImage - Image generation service.
 * @returns {Promise<Object>} Rendering response.
 */
export async function processRenderRequest(
    request,
    generateImage = getImageFromInputs
) {
    const { requestId, shapeInputs, colorInputs } = request;

    try {
        const image = await generateImage(
            shapeInputs,
            colorInputs
        );

        if (!image) {
            throw new Error("Image generation failed.");
        }

        // WHY: Allocate an independently owned buffer.
        // REQ: Never detach the WASM engine's linear memory.
        const data = new Uint8ClampedArray(image.data);

        return {
            requestId,
            success: true,
            image: {
                width: image.width,
                height: image.height,
                data,
            },
        };
    } catch (error) {
        return {
            requestId,
            success: false,
            error: error instanceof Error
                ? error.message
                : String(error),
        };
    }
}

/*
 * OBS: Register browser worker messaging only when running
 *      inside a dedicated Web Worker.
 *
 * WHY: Node.js tests can import processRenderRequest()
 *      without requiring browser globals.
 */

if (
    typeof DedicatedWorkerGlobalScope !== "undefined" &&
    self instanceof DedicatedWorkerGlobalScope
) {
    self.addEventListener("message", async (event) => {
        const response = await processRenderRequest(event.data);

        if (response.success) {
            // WHY: Transfer buffer ownership rather than copying
            //      millions of RGBA components between threads.
            self.postMessage(
                response,
                [response.image.data.buffer]
            );
        } else {
            self.postMessage(response);
        }
    });
}
