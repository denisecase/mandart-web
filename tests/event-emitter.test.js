// ============================================================
// tests/event-emitter.test.js
// ============================================================
// WHAT: Verify the MandArt event emitter.
//
// WHY: Reliable event delivery is essential for predictable
//      state management and responsive rendering.
//
// REQ: Notify subscribers of the correct events.
// REQ: Preserve event arguments and listener ordering.
// REQ: Support independent subscriptions and unsubscription.
// REQ: Isolate separate event emitter instances.
//
// RUN: npm test
// ============================================================

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createEventEmitter } from '../utils/event-emitter.js';

// === Event Emitter Creation ===

test('createEventEmitter exposes on and emit methods', () => {
    const emitter = createEventEmitter();

    assert.equal(typeof emitter.on, 'function');
    assert.equal(typeof emitter.emit, 'function');
});

test('event emitter instances are independent', () => {
    const first = createEventEmitter();
    const second = createEventEmitter();

    let calls = 0;

    first.on('change', () => calls++);

    second.emit('change');

    assert.equal(calls, 0);

    first.emit('change');

    assert.equal(calls, 1);
});

// === Event Subscription and Delivery ===

test('emit notifies a subscribed listener', () => {
    const emitter = createEventEmitter();

    let calls = 0;

    emitter.on('change', () => calls++);
    emitter.emit('change');

    assert.equal(calls, 1);
});

test('emit supports repeated notifications', () => {
    const emitter = createEventEmitter();

    let calls = 0;

    emitter.on('change', () => calls++);

    emitter.emit('change');
    emitter.emit('change');
    emitter.emit('change');

    assert.equal(calls, 3);
});

test('emit notifies multiple subscribers', () => {
    const emitter = createEventEmitter();

    let firstCalls = 0;
    let secondCalls = 0;

    emitter.on('change', () => firstCalls++);
    emitter.on('change', () => secondCalls++);

    emitter.emit('change');

    assert.equal(firstCalls, 1);
    assert.equal(secondCalls, 1);
});

test('emit preserves listener registration order', () => {
    const emitter = createEventEmitter();
    const calls = [];

    emitter.on('change', () => calls.push('first'));
    emitter.on('change', () => calls.push('second'));
    emitter.on('change', () => calls.push('third'));

    emitter.emit('change');

    assert.deepEqual(calls, ['first', 'second', 'third']);
});

test('emit without subscribers does not throw', () => {
    const emitter = createEventEmitter();

    assert.doesNotThrow(() => emitter.emit('unknown'));
});

// === Event Isolation ===

test('emit notifies only subscribers to the specified event', () => {
    const emitter = createEventEmitter();

    let shapeChanges = 0;
    let colorChanges = 0;

    emitter.on('shapeChanged', () => shapeChanges++);
    emitter.on('colorChanged', () => colorChanges++);

    emitter.emit('colorChanged');

    assert.equal(shapeChanges, 0);
    assert.equal(colorChanges, 1);
});

test('distinct event names remain independent', () => {
    const emitter = createEventEmitter();
    const calls = [];

    emitter.on('first', () => calls.push('first'));
    emitter.on('second', () => calls.push('second'));

    emitter.emit('second');
    emitter.emit('first');
    emitter.emit('second');

    assert.deepEqual(calls, ['second', 'first', 'second']);
});

// === Event Arguments ===

test('emit delivers an event argument', () => {
    const emitter = createEventEmitter();

    let received;

    emitter.on('change', value => {
        received = value;
    });

    emitter.emit('change', 42);

    assert.equal(received, 42);
});

test('emit preserves multiple arguments and their ordering', () => {
    const emitter = createEventEmitter();

    let received;

    emitter.on('change', (...args) => {
        received = args;
    });

    emitter.emit('change', 'color', 42, true, null);

    assert.deepEqual(received, ['color', 42, true, null]);
});

test('emit delivers object payloads', () => {
    const emitter = createEventEmitter();

    const payload = {
        r: 255,
        g: 128,
        b: 0,
    };

    let received;

    emitter.on('colorChanged', value => {
        received = value;
    });

    emitter.emit('colorChanged', payload);

    assert.deepEqual(received, payload);
});

test('emit supports notifications without arguments', () => {
    const emitter = createEventEmitter();

    let received;

    emitter.on('change', (...args) => {
        received = args;
    });

    emitter.emit('change');

    assert.deepEqual(received, []);
});

// === Unsubscription ===

test('on returns an unsubscribe function', () => {
    const emitter = createEventEmitter();

    const unsubscribe = emitter.on('change', () => {});

    assert.equal(typeof unsubscribe, 'function');
});

test('unsubscribe prevents subsequent notifications', () => {
    const emitter = createEventEmitter();

    let calls = 0;

    const unsubscribe = emitter.on('change', () => calls++);

    emitter.emit('change');
    unsubscribe();
    emitter.emit('change');

    assert.equal(calls, 1);
});

test('unsubscribe does not remove other listeners', () => {
    const emitter = createEventEmitter();

    let firstCalls = 0;
    let secondCalls = 0;

    const unsubscribe = emitter.on('change', () => firstCalls++);
    emitter.on('change', () => secondCalls++);

    unsubscribe();
    emitter.emit('change');

    assert.equal(firstCalls, 0);
    assert.equal(secondCalls, 1);
});

test('unsubscribe does not affect other events', () => {
    const emitter = createEventEmitter();

    let shapeChanges = 0;
    let colorChanges = 0;

    const unsubscribe = emitter.on(
        'shapeChanged',
        () => shapeChanges++,
    );

    emitter.on('colorChanged', () => colorChanges++);

    unsubscribe();

    emitter.emit('shapeChanged');
    emitter.emit('colorChanged');

    assert.equal(shapeChanges, 0);
    assert.equal(colorChanges, 1);
});

test('unsubscribe can be called repeatedly', () => {
    const emitter = createEventEmitter();

    const unsubscribe = emitter.on('change', () => {});

    unsubscribe();

    assert.doesNotThrow(() => unsubscribe());
});

test('listeners can subscribe again after unsubscription', () => {
    const emitter = createEventEmitter();

    let calls = 0;
    const listener = () => calls++;

    const unsubscribe = emitter.on('change', listener);

    unsubscribe();
    emitter.on('change', listener);

    emitter.emit('change');

    assert.equal(calls, 1);
});

// === Event Emitter Regression Tests ===

test('event emitter supports reserved object property names', () => {
    const emitter = createEventEmitter();
    const received = [];

    const names = [
        'constructor',
        'toString',
        '__proto__',
        'hasOwnProperty',
    ];

    for (const name of names) {
        emitter.on(name, () => received.push(name));
    }

    for (const name of names) {
        emitter.emit(name);
    }

    assert.deepEqual(received, names);
});

test('duplicate listener registrations remain independent', () => {
    const emitter = createEventEmitter();

    let calls = 0;
    const listener = () => calls++;

    const unsubscribeFirst = emitter.on('change', listener);
    const unsubscribeSecond = emitter.on('change', listener);

    emitter.emit('change');

    assert.equal(calls, 2);

    unsubscribeFirst();
    emitter.emit('change');

    assert.equal(calls, 3);

    unsubscribeSecond();
    emitter.emit('change');

    assert.equal(calls, 3);
});

test('repeated unsubscription preserves other registrations', () => {
    const emitter = createEventEmitter();

    let calls = 0;
    const listener = () => calls++;

    const unsubscribeFirst = emitter.on('change', listener);

    emitter.on('change', listener);

    unsubscribeFirst();
    unsubscribeFirst();

    emitter.emit('change');

    assert.equal(calls, 1);
});

test('old unsubscribe function cannot remove a new subscription', () => {
    const emitter = createEventEmitter();

    let calls = 0;
    const listener = () => calls++;

    const unsubscribe = emitter.on('change', listener);

    unsubscribe();

    emitter.on('change', listener);

    unsubscribe();

    emitter.emit('change');

    assert.equal(calls, 1);
});

test('on rejects invalid listeners immediately', () => {
    const emitter = createEventEmitter();

    const invalidListeners = [
        null,
        undefined,
        42,
        'listener',
        {},
        [],
        true,
    ];

    for (const listener of invalidListeners) {
        assert.throws(
            () => emitter.on('change', listener),
            TypeError,
        );
    }
});

test('listeners added during emission receive subsequent events', () => {
    const emitter = createEventEmitter();
    const calls = [];

    const second = () => calls.push('second');

    emitter.on('change', () => {
        calls.push('first');
        emitter.on('change', second);
    });

    emitter.emit('change');

    assert.deepEqual(calls, ['first']);

    emitter.emit('change');

    assert.deepEqual(calls, ['first', 'first', 'second']);
});

test('unsubscription during emission preserves current delivery', () => {
    const emitter = createEventEmitter();
    const calls = [];

    emitter.on('change', () => {
        calls.push('first');
        unsubscribeSecond();
    });

    const unsubscribeSecond = emitter.on('change', () => {
        calls.push('second');
    });

    emitter.emit('change');

    assert.deepEqual(calls, ['first', 'second']);

    emitter.emit('change');

    assert.deepEqual(calls, ['first', 'second', 'first']);
});

test('listener can unsubscribe itself during emission', () => {
    const emitter = createEventEmitter();

    let calls = 0;

    const unsubscribe = emitter.on('change', () => {
        calls++;
        unsubscribe();
    });

    emitter.emit('change');
    emitter.emit('change');

    assert.equal(calls, 1);
});

test('event emitter supports nested event delivery', () => {
    const emitter = createEventEmitter();
    const calls = [];

    emitter.on('outer', () => {
        calls.push('outer-start');
        emitter.emit('inner');
        calls.push('outer-end');
    });

    emitter.on('inner', () => {
        calls.push('inner');
    });

    emitter.emit('outer');

    assert.deepEqual(calls, [
        'outer-start',
        'inner',
        'outer-end',
    ]);
});
