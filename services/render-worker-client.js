// services/render-worker-client.js
//
// WHAT: Coordinate image-generation requests to a persistent worker.
// WHY: Keep the browser responsive and avoid computing obsolete
//      intermediate palette changes.
//
// Contract:
// - Create one worker lazily.
// - Reuse the worker across rendering requests.
// - Allow one active request and one pending request.
// - Replace obsolete pending requests with the latest request.
// - Resolve superseded requests with null.
// - Preserve transferred RGBA buffers.
// - Resolve outstanding requests following worker failure.
// - Support controlled disposal and reinitialization.
//
// REQ: Preserve existing image-generation return semantics.
// REQ: Do not silently fall back to expensive main-thread computation
//      after an unexpected worker failure.

import {
    getImageFromInputs,
} from "./wasm-get-image-from-inputs.js";

/**
 * Create the browser rendering worker.
 *
 * WHY: Resolve the worker URL relative to this module.
 *      This supports localhost and GitHub Pages deployment.
 */
function createBrowserWorker() {
    return new Worker(
        new URL("../workers/render-worker.js", import.meta.url),
        { type: "module" }
    );
}

/**
 * Create an independently managed rendering worker client.
 *
 * @param {Function} createWorker - Worker factory.
 * @returns {Object} Worker client.
 */
export function createRenderWorkerClient(
    createWorker = createBrowserWorker
) {
    let worker = null;
    let active = null;
    let pending = null;
    let nextRequestId = 0;

    /**
     * Resolve outstanding requests and release the worker.
     */
    function dispose() {
        if (worker) {
            worker.terminate();
            worker = null;
        }

        if (active) {
            active.resolve(null);
            active = null;
        }

        if (pending) {
            pending.resolve(null);
            pending = null;
        }
    }

    /**
     * Send the latest pending request when the worker is idle.
     */
    function dispatch() {
        if (active || !pending || !worker) {
            return;
        }

        active = pending;
        pending = null;

        try {
            worker.postMessage({
                requestId: active.requestId,
                shapeInputs: active.shapeInputs,
                colorInputs: active.colorInputs,
            });
        } catch (error) {
            console.error(
                "ERROR Render worker dispatch:",
                error
            );

            dispose();
        }
    }

    /**
     * Initialize one persistent rendering worker.
     */
    function initialize() {
        if (worker) {
            return;
        }

        const instance = createWorker();
        worker = instance;

        instance.addEventListener("message", (event) => {
            // REQ: Ignore messages from a disposed worker.
            if (worker !== instance || !active) {
                return;
            }

            const response = event.data;

            // REQ: Responses must match the active request.
            if (response?.requestId !== active.requestId) {
                return;
            }

            const completed = active;
            active = null;

            if (!response.success) {
                console.error(
                    "ERROR Render worker:",
                    response.error
                );
            }

            completed.resolve(
                response.success ? response.image : null
            );

            dispatch();
        });

        const handleFailure = (event) => {
            if (worker !== instance) {
                return;
            }

            console.error(
                "ERROR Render worker failure:",
                event.message || event
            );

            dispose();
        };

        instance.addEventListener("error", handleFailure);
        instance.addEventListener("messageerror", handleFailure);
    }

    /**
     * Request image generation.
     *
     * @param {Object} shapeInputs - Mathematical inputs.
     * @param {Object} colorInputs - Artistic inputs.
     * @returns {Promise<Object|null>} Generated image or null.
     */
    function render(shapeInputs, colorInputs) {
        return new Promise((resolve) => {
            try {
                initialize();

                // WHY: Snapshot inputs when requested, not when
                //      eventually dispatched to the worker.
                const request = {
                    requestId: ++nextRequestId,
                    shapeInputs: structuredClone(shapeInputs),
                    colorInputs: structuredClone(colorInputs),
                    resolve,
                };

                // WHY: Intermediate artistic changes may become
                //      obsolete before computation can begin.
                if (pending) {
                    pending.resolve(null);
                }

                pending = request;
                dispatch();
            } catch (error) {
                console.error(
                    "ERROR Unable to request worker rendering:",
                    error
                );

                resolve(null);
            }
        });
    }

    return {
        render,
        dispose,
    };
}

// WHY: Retain one client and one worker during normal application use.
//      This preserves the worker's initialized WASM geometry cache.

const renderWorkerClient = createRenderWorkerClient();

/**
 * Generate artwork without blocking the browser main thread.
 *
 * OBS: Node.js and environments without browser Worker support
 *      retain access to the existing image-generation service.
 */
export async function getImageFromWorker(
    shapeInputs,
    colorInputs
) {
    if (typeof Worker === "undefined") {
        return getImageFromInputs(shapeInputs, colorInputs);
    }

    return renderWorkerClient.render(
        shapeInputs,
        colorInputs
    );
}

/**
 * Release rendering resources.
 */
export function disposeRenderWorker() {
    renderWorkerClient.dispose();
}
