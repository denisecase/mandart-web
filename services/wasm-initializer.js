// services/wasm-initializer.js
// Manages initialization of the MandArt WASM engine.
//
// Contract:
// - Load and initialize the WASM module only once.
// - Share initialization across concurrent requests.
// - Expose only successfully initialized modules.
// - Allow retry after unsuccessful initialization.

import { WASM_JS_PATH } from "../constants.js";

// Store WASM module locally to avoid global pollution.
let wasmModule = null;

// WHY: Concurrent callers must share one initialization operation.
let initializationPromise = null;

/**
 * Initialize the WASM module.
 * @param {Function} loadModule - Optional module loader.
 * @returns {Promise<Object|null>} The initialized WASM module, or null if failed.
 */
export async function initWasmService(
    loadModule = (path) => import(path)
) {
    if (wasmModule) {
        return wasmModule;
    }

    // REQ: Share an initialization operation already underway.
    if (initializationPromise) {
        return initializationPromise;
    }

    // WHY: Defer execution until the promise has been assigned.
    //      This also handles synchronous loader failures safely.
    initializationPromise = Promise.resolve().then(async () => {
        try {
            // WHY: Explicit loader dependency supports isolated tests.
            //      Production continues using dynamic import by default.
            const module = await loadModule(WASM_JS_PATH);

            // REQ: Reject invalid module representations.
            if (
                !module ||
                typeof module !== "object" ||
                Array.isArray(module)
            ) {
                throw new TypeError("Invalid WASM module.");
            }

            // If the module has a default function, call it to initialize.
            if (typeof module.default === "function") {
                await module.default();
            }

            // REQ: Publish the module only after successful initialization.
            wasmModule = module;

            console.log("WASM module loaded successfully");

            return wasmModule;
        } catch (error) {
            console.error("ERROR WASM: Error loading module:", error);

            return null;
        } finally {
            // REQ: Allow a later retry following unsuccessful initialization.
            initializationPromise = null;
        }
    });

    return initializationPromise;
}

/**
 * Get the initialized WASM module.
 * @returns {Object|null} The WASM module, or null if not initialized.
 */
export function getWasmModule() {
    return wasmModule;
}
