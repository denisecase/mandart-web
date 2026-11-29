// utils/event-emitter.js

/**
 * Creates a simple event emitter.
 * @returns {Object} An event emitter with `on` and `emit` methods.
 */
export function createEventEmitter() {
    // WHY: Map avoids collisions with inherited object properties
    //      such as constructor, toString, and __proto__.
    const events = new Map();

    return {
        /**
         * Subscribe to an event.
         * @param {string} event - The event name.
         * @param {Function} listener - The callback to invoke when the event is emitted.
         * @returns {Function} Unsubscribe function.
         */
        on(event, listener) {
            // REQ: Reject invalid listeners at subscription time.
            if (typeof listener !== 'function') {
                throw new TypeError('Event listener must be a function');
            }

            if (!events.has(event)) {
                events.set(event, []);
            }

            // WHY: Each registration has its own identity, even
            //      when the same listener is registered multiple times.
            const subscription = { listener };
            events.get(event).push(subscription);

            // Return an unsubscribe function.
            return () => {
                const subscriptions = events.get(event);

                if (!subscriptions) {
                    return;
                }

                // REQ: Remove only this specific subscription.
                const index = subscriptions.indexOf(subscription);

                if (index !== -1) {
                    subscriptions.splice(index, 1);
                }

                // WHY: Remove unused event entries.
                if (subscriptions.length === 0) {
                    events.delete(event);
                }
            };
        },

        /**
         * Emit an event.
         * @param {string} event - The event name.
         * @param  {...any} args - Arguments to pass to the event listeners.
         */
        emit(event, ...args) {
            const subscriptions = events.get(event);

            if (!subscriptions) {
                return;
            }

            // WHY: Use a snapshot so subscription changes during
            //      emission do not disrupt current event delivery.
            // REQ: Preserve listener registration order.
            for (const { listener } of [...subscriptions]) {
                listener(...args);
            }
        }
    };
}
