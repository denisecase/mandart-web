// render/render-canvas.js
// Handles image generation & applies updates to Canvas.js.
// REQ: Follow the MandArt engine grid representation contract.
// REF: https://github.com/denisecase/mandart-engine-rust/blob/main/ARCH.md
// REQ: Preserve row-major pixel ordering.
// REQ: Preserve image width, height, and orientation.
//
// Contract:
// - Generate images using current shape and color inputs.
// - Do not submit empty palettes to the mathematical engine.
// - Preserve the engine's RGBA representation.
// - Prevent outdated rendering requests from overwriting newer ones.
// - Render each accepted image once.
// - Report rendering success only after drawing completes.
// - Leave automatic rendering subscriptions to the wiring module.

import { getImageFromWorker } from "../services/render-worker-client.js";
import { getShapeState } from "../state/state-shape-inputs.js";
import { getColorState } from "../state/state-color-inputs.js";
import { initCanvas } from "../components/Canvas.js";
import { getUIElement } from "../globals.js";
import { renderArtworkStatus } from "./render-artwork-status.js";
import { eventBus } from "../utils/event-bus.js";

let canvasInstance = null;

// WHY: Asynchronous rendering requests may finish out of order.
//      Only the most recent request may update the canvas.
let latestRenderRequest = 0;

// WHY: Collection thumbnails must represent the exact
//      mathematical and artistic inputs being saved.
let lastRenderedInputs = null;

/**
 * Return the inputs represented by the last successful render.
 *
 * REQ: Return an independent snapshot.
 */
export function getLastRenderedInputs() {
  return lastRenderedInputs === null
    ? null
    : structuredClone(lastRenderedInputs);
}

/**
 * Initializes the canvas instance.
 * Call this after initGlobals() has been executed.
 * @returns {Object|null} Initialized canvas instance.
 */
export function initRenderCanvas() {
  // REQ: Avoid duplicate Canvas instances and subscriptions.
  if (canvasInstance && canvasInstance.canvas && canvasInstance.ctx) {
    return canvasInstance;
  }

  const canvasElement = getUIElement("canvas");

  if (!canvasElement) {
    console.error("ERROR initRenderCanvas: Canvas element not found.");

    return null;
  }

  canvasInstance = initCanvas();

  if (!canvasInstance || !canvasInstance.canvas || !canvasInstance.ctx) {
    console.error("ERROR initRenderCanvas: Canvas initialization failed.");

    canvasInstance = null;
  }

  return canvasInstance;
}

/**
 * Determine whether inputs are ready for image generation.
 * @param {Object} shapeInputs - Mathematical shape inputs.
 * @param {Object} colorInputs - Artistic color inputs.
 * @returns {boolean} Whether rendering may proceed.
 */
function areRenderInputsReady(shapeInputs, colorInputs) {
  if (!shapeInputs || !colorInputs) {
    return false;
  }

  // OBS: Empty palettes are permitted in application state.
  // REQ: Do not submit empty palettes to the Rust engine.
  return (
    Number.isInteger(colorInputs.n_colors) &&
    colorInputs.n_colors > 0 &&
    Array.isArray(colorInputs.colors) &&
    colorInputs.colors.length === colorInputs.n_colors
  );
}

/**
 * Validate the returned image representation.
 * @param {Object} imageData - Image returned by the WASM service.
 * @param {Object} shapeInputs - Requested mathematical shape.
 * @returns {boolean} Whether the image matches the contract.
 */
function isValidImageData(imageData, shapeInputs) {
  if (!imageData || typeof imageData !== "object") {
    return false;
  }

  const { width, height, data } = imageData;

  // REQ: Preserve requested image dimensions and orientation.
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

  // REQ: Canvas ImageData contains four components per pixel.
  // REQ: Flat RGBA index = (y * width + x) * 4 + channel.
  const expectedLength = width * height * 4;

  return (
    Number.isSafeInteger(expectedLength) &&
    (Array.isArray(data) || ArrayBuffer.isView(data)) &&
    data.length === expectedLength
  );
}

/**
 * Renders the current state to the canvas.
 * @param {Object} options - Optional dependency overrides.
 * @param {Function} options.generateImage - Function to generate image from inputs.
 * @param {Function} options.getElement - Function to get UI elements.
 * @param {Function} options.initializeCanvas - Function to initialize the canvas.
 * @param {Function} options.createImageData - Function to create ImageData objects.
 * @param {Function} options.scheduleFrame - Function to schedule animation frames.
 * @returns {Promise<boolean>} Success status.
 */
export async function renderCanvas({
  // WHY: Execute mathematical image generation off the UI thread.
  generateImage = getImageFromWorker,
  getElement = getUIElement,
  initializeCanvas = initRenderCanvas,
  createImageData = (data, width, height) => new ImageData(data, width, height),
  scheduleFrame = (callback) => requestAnimationFrame(callback),
} = {}) {
  // REQ: Invalidate earlier requests even when the current
  //      state is not ready for rendering.
  const requestId = ++latestRenderRequest;

  try {
    // Ensure the UI canvas is available.
    const canvasElement = getElement("canvas");

    if (!canvasElement) {
      console.error("ERROR renderCanvas: Canvas element not found in the DOM.");

      return false;
    }

    const shapeInputs = getShapeState();
    const colorInputs = getColorState();

    if (!areRenderInputsReady(shapeInputs, colorInputs)) {
      // OBS: An empty palette is a valid intermediate
      //      application state, but is not renderable.
      return false;
    }

    // Ensure we have a valid canvas instance before rendering.
    const canvas = initializeCanvas();

    if (!canvas) {
      return false;
    }

    // WHY: Image generation can take several seconds.
    //      Keep users informed while the worker computes.
    renderArtworkStatus(true);

    // Fetch image data before rendering.
    const imageData = await generateImage(shapeInputs, colorInputs);

    // REQ: Discard outdated asynchronous results.
    if (requestId !== latestRenderRequest) {
      return false;
    }

    if (!isValidImageData(imageData, shapeInputs)) {
      console.error("ERROR renderCanvas: Invalid generated image.");

      return false;
    }

    // Format the image data into an ImageData object.
    // REQ: Preserve the existing row-major RGBA ordering.
    // WHY: Worker responses already contain transferable
    //      Uint8ClampedArray buffers. Avoid copying them again.
    const rgbaData =
      imageData.data instanceof Uint8ClampedArray
        ? imageData.data
        : new Uint8ClampedArray(imageData.data);

    const formattedImageData = createImageData(
      rgbaData,
      imageData.width,
      imageData.height,
    );

    // REQ: Report success after the canvas has been updated.
    return await new Promise((resolve, reject) => {
      scheduleFrame(() => {
        try {
          // WHY: Another render may have been requested
          //      while waiting for the animation frame.
          if (requestId !== latestRenderRequest) {
            resolve(false);
            return;
          }

          canvas.setCanvasDimensions(imageData.width, imageData.height);

          canvas.renderCanvas(formattedImageData);

          // REQ: Record inputs only after successful drawing.
          lastRenderedInputs = structuredClone({
            shape: shapeInputs,
            color: colorInputs,
          });

          // REQ: Notify presentation controllers only after
          //      the latest accepted image has been drawn.
          eventBus.emit("artwork-rendered", {
            shape: shapeInputs,
          });

          resolve(true);
        } catch (error) {
          reject(error);
        }
      });
    });
  } catch (error) {
    console.error("ERROR renderCanvas: Error rendering image.", error);

    return false;
  } finally {
    // REQ: An outdated rendering request MUST NOT hide
    //      the progress indicator for a newer request.
    if (requestId === latestRenderRequest) {
      renderArtworkStatus(false);

      // WHY: Release pending presentation previews even
      //      if the latest rendering request failed.
      eventBus.emit("artwork-render-settled");
    }
  }
}
