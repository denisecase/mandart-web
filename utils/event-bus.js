// utils/event-bus.js
//
// WHAT: Provides the shared application event bus.
//
// WHY: Centralize event-based communication between application modules.
// WHY: Reuse the verified event emitter rather than duplicate its logic.
//
// REQ: Preserve the existing subscribe and emit interface.
// REQ: Share one application-wide event bus instance.

import {
    createEventEmitter as createEmitter,
} from './event-emitter.js';

/**
 * Creates an independent event bus.
 * @returns {Object} An event bus with subscribe and emit methods.
 */
export function createEventEmitter() {
    const emitter = createEmitter();

    return {
        // WHY: Preserve the existing event bus subscription interface.
        subscribe: emitter.on,
        emit: emitter.emit,
    };
}

// WHY: Application modules share a single event bus instance.
export const eventBus = createEventEmitter();
