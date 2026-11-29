// wiring/wiring-canvas.js
// Listens to shape & color state changes and triggers rendering.
//
// Contract:
// - Subscribe to coordinated application state changes.
// - Render only when mathematical or artistic inputs change.
// - Preserve exact numerical change detection.
// - Ignore unrelated file and catalog metadata changes.
// - Preserve explicit forced rendering.
// - Prevent duplicate initialization subscriptions.

import {
    eventBus,
    getState,
    subscribeToStateChanges,
} from "../state/state-all.js";

import { renderCanvas } from "../render/render-canvas.js";

// WHY: Prevent duplicate rendering subscriptions.
let unsubscribeState = null;
let unsubscribeForceRender = null;

let previousInputs = null;

/**
 * Compare rendering input values, including nested arrays.
 * @param {*} first - First value.
 * @param {*} second - Second value.
 * @returns {boolean} Whether the values are identical.
 */
function renderingValuesAreEqual(first, second) {
    // REQ: Preserve exact numerical precision and signed zero.
    if (Object.is(first, second)) {
        return true;
    }

    if (
        first === null ||
        second === null ||
        typeof first !== "object" ||
        typeof second !== "object"
    ) {
        return false;
    }

    if (Array.isArray(first) !== Array.isArray(second)) {
        return false;
    }

    if (
        Array.isArray(first) &&
        first.length !== second.length
    ) {
        return false;
    }

    const firstKeys = Object.keys(first);
    const secondKeys = Object.keys(second);

    return (
        firstKeys.length === secondKeys.length &&
        firstKeys.every(
            (key) =>
                Object.hasOwn(second, key) &&
                renderingValuesAreEqual(
                    first[key],
                    second[key]
                )
        )
    );
}

/**
 * Extract the mathematical and artistic rendering inputs.
 * @param {Object} state - Application state snapshot.
 * @returns {Object} Rendering inputs.
 */
function getRenderingInputs(state) {
    return {
        shape: state.shape,
        color: state.color,
    };
}

/**
 * Handle coordinated application state changes.
 * @param {Object} state - Application state snapshot.
 * @param {Function} render - Rendering function to invoke on state changes.
 */
function onStateChanged(state, render) {
    const inputs = getRenderingInputs(state);

    // WHY: File identity and catalog selection changes alone
    //      do not change the rendered artwork.
    if (renderingValuesAreEqual(previousInputs, inputs)) {
        return;
    }

    previousInputs = inputs;

    // REQ: The rendering entry point validates render readiness.
    void render();
}

/**
 * Initializes event wiring for canvas rendering.
 * @param {Function} render - Rendering function to invoke on state changes.
 */
export function initCanvasWiring(render = renderCanvas) {
    // REQ: Register rendering subscriptions only once.
    if (unsubscribeState !== null) {
        return;
    }

    // WHY: Establish a baseline without forcing an initial render.
    //      Artwork loading and application startup retain control
    //      over the initial rendering request.
    previousInputs = getRenderingInputs(getState());

    unsubscribeState = subscribeToStateChanges(
        (state) => onStateChanged(state, render)
    );

    // REQ: Preserve explicit forced rendering capability.
    unsubscribeForceRender = eventBus.subscribe(
        "force-render-canvas",
        () => {
            previousInputs = getRenderingInputs(getState());
            void render();
        }
    );
}

/**
 * Dispose of canvas event wiring.
 *
 * Supports controlled reinitialization and test isolation.
 */
export function disposeCanvasWiring() {
    if (unsubscribeState !== null) {
        unsubscribeState();
        unsubscribeState = null;
    }

    if (unsubscribeForceRender !== null) {
        unsubscribeForceRender();
        unsubscribeForceRender = null;
    }

    previousInputs = null;
}
