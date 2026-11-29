// services/wasm-get-image-from-inputs.js
// Generates an image using WASM and ensures module readiness.
// REQ: Follow the MandArt engine grid representation contract.
// REF: https://github.com/denisecase/mandart-engine-rust/blob/main/ARCH.md
// REQ: Preserve row-major pixel ordering.
// REQ: Preserve image width, height, and orientation.
//
// Contract:
// - Use the initialized WASM module when available.
// - Initialize WASM when necessary.
// - Preserve mathematical and artistic input values.
// - Prevent empty palettes from reaching the engine.
// - Preserve image dimensions and RGBA pixel ordering.
// - Reject invalid engine responses.
// - Return null following unsuccessful image generation.

import {
    getWasmModule,
    initWasmService,
} from "./wasm-initializer.js";

/**
 * Determine whether inputs are ready for image generation.
 * @param {Object} shapeInputs - Mathematical shape inputs.
 * @param {Object} colorInputs - Artistic color inputs.
 * @returns {boolean} Whether image generation may proceed.
 */
function areImageInputsReady(shapeInputs, colorInputs) {
    if (
        !shapeInputs ||
        typeof shapeInputs !== "object" ||
        Array.isArray(shapeInputs) ||
        !colorInputs ||
        typeof colorInputs !== "object" ||
        Array.isArray(colorInputs)
    ) {
        return false;
    }

    // REQ: Image dimensions must be positive integers.
    if (
        !Number.isInteger(shapeInputs.image_width) ||
        shapeInputs.image_width < 1 ||
        !Number.isInteger(shapeInputs.image_height) ||
        shapeInputs.image_height < 1
    ) {
        return false;
    }

    // OBS: Empty palettes are permitted in application state.
    // REQ: Never submit an empty palette to the Rust engine.
    return (
        Number.isInteger(colorInputs.n_colors) &&
        colorInputs.n_colors > 0 &&
        Array.isArray(colorInputs.colors) &&
        colorInputs.colors.length === colorInputs.n_colors
    );
}

/**
 * Validate the image returned by the WASM engine.
 * @param {Object} image - Generated image.
 * @param {Object} shapeInputs - Requested mathematical shape.
 * @returns {boolean} Whether the image matches the engine contract.
 */
function isValidGeneratedImage(image, shapeInputs) {
    if (!image || typeof image !== "object") {
        return false;
    }

    const { width, height, data } = image;

    // REQ: Preserve requested dimensions and orientation.
    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1 ||
        width !== shapeInputs.image_width ||
        height !== shapeInputs.image_height
    ) {
        return false;
    }

    // REQ: Each pixel contains four RGBA components.
    // REQ: Flat RGBA index = (y * width + x) * 4 + channel.
    const expectedLength = width * height * 4;

    return (
        Number.isSafeInteger(expectedLength) &&
        (
            Array.isArray(data) ||
            ArrayBuffer.isView(data)
        ) &&
        data.length === expectedLength
    );
}

/**
 * Generates an image using the WASM module from shape and color inputs.
 * @param {Object} shapeInputs - Shape data for the MandArt image.
 * @param {Object} colorInputs - Color data for the MandArt image.
 * @param {Object} [dependencies] - Optional WASM service dependencies.
 * @returns {Promise<Object|null>} Image data object or null if generation fails.
 */
export async function getImageFromInputs(
    shapeInputs,
    colorInputs,
    {
        getModule = getWasmModule,
        initialize = initWasmService,
    } = {}
) {
    try {
        // REQ: Validate render readiness before initializing WASM
        //      or invoking the mathematical engine.
        if (!areImageInputsReady(shapeInputs, colorInputs)) {
            console.error("ERROR WASM: Invalid image inputs.");

            return null;
        }

        // Ensure WASM is loaded before proceeding.
        let wasmModule = getModule();

        if (!wasmModule) {
            wasmModule = await initialize();
        }

        // Double-check WASM module and function.
        if (
            !wasmModule ||
            typeof wasmModule.api_get_image_from_inputs !== "function"
        ) {
            console.error(
                "ERROR WASM: api_get_image_from_inputs is unavailable."
            );

            return null;
        }

        // REQ: Preserve mathematical precision and palette ordering.
        //      Pass inputs without rounding, reordering, or conversion.
        const image = await wasmModule.api_get_image_from_inputs(
            shapeInputs,
            colorInputs
        );

        // REQ: Verify the engine's image representation before
        //      returning it to rendering or other consumers.
        if (!isValidGeneratedImage(image, shapeInputs)) {
            console.error("ERROR WASM: Invalid generated image.");

            return null;
        }

        return image;
    } catch (error) {
        console.error("ERROR WASM: Error in image generation:", error);

        return null;
    }
}
