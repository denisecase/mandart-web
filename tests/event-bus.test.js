// ============================================================
// tests/event-bus.test.js
// ============================================================
// WHAT: Verify the MandArt event bus interface.
//
// WHY: Ensure application-wide event communication remains
//      compatible with the verified event emitter.
//
// REQ: Preserve the subscribe and emit interface.
// REQ: Support independent event bus instances.
// REQ: Provide a shared application-wide event bus.
// REQ: Preserve event isolation and subscription semantics.
//
// RUN: npm test
// ============================================================

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    createEventEmitter,
    eventBus,
} from '../utils/event-bus.js';

// === Event Bus Interface ===

test('event bus exposes subscribe and emit methods', () => {
    const bus = createEventEmitter();

    assert.equal(typeof bus.subscribe, 'function');
    assert.equal(typeof bus.emit, 'function');
});

test('shared event bus exposes subscribe and emit methods', () => {
    assert.equal(typeof eventBus.subscribe, 'function');
    assert.equal(typeof eventBus.emit, 'function');
});

test('event bus instances are independent', () => {
    const first = createEventEmitter();
    const second = createEventEmitter();

    let calls = 0;

    first.subscribe('change', () => calls++);

    second.emit('change');

    assert.equal(calls, 0);

    first.emit('change');

    assert.equal(calls, 1);
});

// === Event Delivery ===

test('event bus delivers notifications and arguments', () => {
    const bus = createEventEmitter();

    let received;

    bus.subscribe('change', (...args) => {
        received = args;
    });

    bus.emit('change', 'color', 42);

    assert.deepEqual(received, ['color', 42]);
});

test('event bus isolates shape and color notifications', () => {
    const bus = createEventEmitter();

    let shapeChanges = 0;
    let colorChanges = 0;

    bus.subscribe('shapeChanged', () => shapeChanges++);
    bus.subscribe('colorChanged', () => colorChanges++);

    bus.emit('colorChanged');

    assert.equal(shapeChanges, 0);
    assert.equal(colorChanges, 1);

    bus.emit('shapeChanged');

    assert.equal(shapeChanges, 1);
    assert.equal(colorChanges, 1);
});

test('event bus preserves listener registration order', () => {
    const bus = createEventEmitter();
    const calls = [];

    bus.subscribe('change', () => calls.push('first'));
    bus.subscribe('change', () => calls.push('second'));

    bus.emit('change');

    assert.deepEqual(calls, ['first', 'second']);
});

// === Subscription Lifecycle ===

test('event bus subscribe returns an unsubscribe function', () => {
    const bus = createEventEmitter();

    const unsubscribe = bus.subscribe('change', () => {});

    assert.equal(typeof unsubscribe, 'function');
});

test('event bus supports unsubscription', () => {
    const bus = createEventEmitter();

    let calls = 0;

    const unsubscribe = bus.subscribe('change', () => calls++);

    bus.emit('change');

    unsubscribe();

    bus.emit('change');

    assert.equal(calls, 1);
});

// === Inherited Event Emitter Requirements ===

test('event bus supports reserved object property names', () => {
    const bus = createEventEmitter();

    let calls = 0;

    bus.subscribe('__proto__', () => calls++);

    bus.emit('__proto__');

    assert.equal(calls, 1);
});

test('event bus rejects invalid listeners immediately', () => {
    const bus = createEventEmitter();

    assert.throws(
        () => bus.subscribe('change', null),
        TypeError,
    );
});

test('event bus preserves independent duplicate subscriptions', () => {
    const bus = createEventEmitter();

    let calls = 0;
    const listener = () => calls++;

    const unsubscribe = bus.subscribe('change', listener);

    bus.subscribe('change', listener);

    unsubscribe();

    bus.emit('change');

    assert.equal(calls, 1);
});

// === Shared Application Event Bus ===

test('shared event bus delivers application notifications', () => {
    // WHY: Use a unique event name to avoid interfering
    //      with other application subscriptions.
    const event = 'test:shared-event-bus';

    let received;

    const unsubscribe = eventBus.subscribe(event, value => {
        received = value;
    });

    try {
        eventBus.emit(event, 42);

        assert.equal(received, 42);
    } finally {
        // REQ: Do not leave subscriptions in shared application state.
        unsubscribe();
    }
});

test('shared event bus remains independent of new instances', () => {
    const bus = createEventEmitter();
    const event = 'test:event-bus-isolation';

    let calls = 0;

    const unsubscribe = eventBus.subscribe(event, () => calls++);

    try {
        bus.emit(event);

        assert.equal(calls, 0);
    } finally {
        unsubscribe();
    }
});
