// ============================================================
// tests/wasm-initializer.test.js
// ============================================================
// WHAT: Verify MandArt WASM module initialization.
//
// WHY: Rendering and file-loading services depend on a
//      reliably initialized mathematical engine.
//
// REQ: Load and initialize the WASM module only once.
// REQ: Share initialization across concurrent requests.
// REQ: Expose only successfully initialized modules.
// REQ: Allow retry after unsuccessful initialization.
// REQ: Avoid browser dependencies during unit testing.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

let nextTestId = 0;

// === Test Fixtures ===

/**
 * Create an independent WASM initializer module.
 *
 * WHY: Each initializer maintains a module-level cache.
 *      Isolate tests without adding a production reset function.
 */
async function createInitializer() {
    nextTestId++;

    return import(
        `../services/wasm-initializer.js?test=${nextTestId}`
    );
}

/**
 * Create a manually controlled asynchronous operation.
 */
function makeDeferred() {
    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return {
        promise,
        resolve,
        reject,
    };
}

/**
 * Create a simulated WASM module and module loader.
 */
function makeWasmHarness() {
    const calls = {
        load: 0,
        initialize: 0,
        paths: [],
    };

    const module = {
        async default() {
            calls.initialize++;
        },

        api_get_image_from_inputs() {
            return null;
        },
    };

    async function loadModule(path) {
        calls.load++;
        calls.paths.push(path);

        return module;
    }

    return {
        calls,
        module,
        loadModule,
    };
}

// === Initial State ===

test("WASM module is initially unavailable", async () => {
    const service = await createInitializer();

    assert.equal(service.getWasmModule(), null);
});

test("importing the initializer does not initialize WASM", async () => {
    const service = await createInitializer();

    assert.equal(service.getWasmModule(), null);
    assert.equal(typeof service.initWasmService, "function");
});

// === Successful Initialization ===

test("initWasmService loads the WASM module", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    const result = await service.initWasmService(
        harness.loadModule,
    );

    assert.equal(result, harness.module);
    assert.equal(harness.calls.load, 1);
});

test("initWasmService initializes the loaded module", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    await service.initWasmService(harness.loadModule);

    assert.equal(harness.calls.initialize, 1);
});

test("initWasmService supplies the configured module path", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    const { WASM_JS_PATH } = await import("../constants.js");

    await service.initWasmService(harness.loadModule);

    assert.deepEqual(harness.calls.paths, [
        WASM_JS_PATH,
    ]);
});

test("getWasmModule returns the initialized module", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    await service.initWasmService(harness.loadModule);

    assert.equal(
        service.getWasmModule(),
        harness.module,
    );
});

test("initialized module retains its exported API", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    const result = await service.initWasmService(
        harness.loadModule,
    );

    assert.equal(
        result.api_get_image_from_inputs,
        harness.module.api_get_image_from_inputs,
    );
});

test("initialization supports modules without a default initializer", async () => {
    const service = await createInitializer();

    const module = {
        api_get_image_from_inputs() {
            return null;
        },
    };

    assert.equal(
        await service.initWasmService(async () => module),
        module,
    );

    assert.equal(service.getWasmModule(), module);
});

// === Module Reuse ===

test("repeated initialization reuses the loaded module", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    const first = await service.initWasmService(
        harness.loadModule,
    );

    const second = await service.initWasmService(
        harness.loadModule,
    );

    assert.equal(first, second);
    assert.equal(harness.calls.load, 1);
    assert.equal(harness.calls.initialize, 1);
});

test("cached initialization does not call another module loader", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    await service.initWasmService(harness.loadModule);

    let additionalCalls = 0;

    const result = await service.initWasmService(async () => {
        additionalCalls++;
        return {};
    });

    assert.equal(result, harness.module);
    assert.equal(additionalCalls, 0);
});

// === Concurrent Initialization ===

test("concurrent initialization requests load WASM once", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();

    const results = await Promise.all([
        service.initWasmService(harness.loadModule),
        service.initWasmService(harness.loadModule),
        service.initWasmService(harness.loadModule),
    ]);

    assert.equal(harness.calls.load, 1);
    assert.equal(harness.calls.initialize, 1);

    for (const result of results) {
        assert.equal(result, harness.module);
    }
});

test("concurrent requests share a pending module load", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();
    const deferred = makeDeferred();

    let loadCalls = 0;

    const loadModule = () => {
        loadCalls++;
        return deferred.promise;
    };

    const first = service.initWasmService(loadModule);
    const second = service.initWasmService(loadModule);

    deferred.resolve(harness.module);

    const results = await Promise.all([first, second]);

    assert.equal(loadCalls, 1);
    assert.equal(harness.calls.initialize, 1);

    assert.equal(results[0], harness.module);
    assert.equal(results[1], harness.module);
});

test("module remains unavailable while loading is pending", async () => {
    const service = await createInitializer();
    const harness = makeWasmHarness();
    const deferred = makeDeferred();

    const request = service.initWasmService(
        () => deferred.promise,
    );

    assert.equal(service.getWasmModule(), null);

    deferred.resolve(harness.module);

    assert.equal(await request, harness.module);
    assert.equal(service.getWasmModule(), harness.module);
});

test("module remains unavailable while initialization is pending", async () => {
    const service = await createInitializer();

    const started = makeDeferred();
    const deferred = makeDeferred();

    const module = {
        default() {
            started.resolve();
            return deferred.promise;
        },
    };

    const request = service.initWasmService(
        async () => module,
    );

    await started.promise;

    assert.equal(service.getWasmModule(), null);

    deferred.resolve();

    assert.equal(await request, module);
    assert.equal(service.getWasmModule(), module);
});

test("concurrent requests wait for the default initializer", async () => {
    const service = await createInitializer();

    const started = makeDeferred();
    const deferred = makeDeferred();

    let initializeCalls = 0;

    const module = {
        default() {
            initializeCalls++;
            started.resolve();
            return deferred.promise;
        },
    };

    const first = service.initWasmService(
        async () => module,
    );

    await started.promise;

    const second = service.initWasmService(
        async () => module,
    );

    assert.equal(service.getWasmModule(), null);

    deferred.resolve();

    const results = await Promise.all([first, second]);

    assert.equal(initializeCalls, 1);
    assert.equal(results[0], module);
    assert.equal(results[1], module);
});

// === Initialization Failures ===

test("module loading failures return null", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();

    const result = await service.initWasmService(async () => {
        throw new Error("Module loading failure");
    });

    assert.equal(result, null);
    assert.equal(service.getWasmModule(), null);
});

test("synchronous module loader failures return null", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();

    const result = await service.initWasmService(() => {
        throw new Error("Synchronous loading failure");
    });

    assert.equal(result, null);
    assert.equal(service.getWasmModule(), null);
});

test("default initializer failures return null", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();

    const module = {
        async default() {
            throw new Error("WASM initialization failure");
        },
    };

    const result = await service.initWasmService(
        async () => module,
    );

    assert.equal(result, null);
    assert.equal(service.getWasmModule(), null);
});

test("invalid loaded module representations return null", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();

    for (const value of [
        null,
        undefined,
        42,
        true,
        "invalid module",
        [],
    ]) {
        const result = await service.initWasmService(
            async () => value,
        );

        assert.equal(result, null);
        assert.equal(service.getWasmModule(), null);
    }
});

test("concurrent initialization failures are shared", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();
    const deferred = makeDeferred();

    let loadCalls = 0;

    const loadModule = () => {
        loadCalls++;
        return deferred.promise;
    };

    const first = service.initWasmService(loadModule);
    const second = service.initWasmService(loadModule);

    deferred.reject(new Error("Module loading failure"));

    const results = await Promise.all([first, second]);

    assert.deepEqual(results, [null, null]);
    assert.equal(loadCalls, 1);
    assert.equal(service.getWasmModule(), null);
});

// === Failure Recovery ===

test("initialization can retry after a loading failure", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();
    const harness = makeWasmHarness();

    assert.equal(
        await service.initWasmService(async () => {
            throw new Error("Initial loading failure");
        }),
        null,
    );

    assert.equal(
        await service.initWasmService(harness.loadModule),
        harness.module,
    );

    assert.equal(service.getWasmModule(), harness.module);
});

test("initialization can retry after a synchronous loading failure", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();
    const harness = makeWasmHarness();

    assert.equal(
        await service.initWasmService(() => {
            throw new Error("Synchronous loading failure");
        }),
        null,
    );

    assert.equal(
        await service.initWasmService(harness.loadModule),
        harness.module,
    );
});

test("initialization can retry after a default initializer failure", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();
    const harness = makeWasmHarness();

    const failedModule = {
        async default() {
            throw new Error("Initialization failure");
        },
    };

    assert.equal(
        await service.initWasmService(
            async () => failedModule,
        ),
        null,
    );

    assert.equal(
        await service.initWasmService(harness.loadModule),
        harness.module,
    );

    assert.equal(harness.calls.initialize, 1);
});

test("initialization can retry after an invalid module response", async (t) => {
    t.mock.method(console, "error", () => {});

    const service = await createInitializer();
    const harness = makeWasmHarness();

    assert.equal(
        await service.initWasmService(async () => null),
        null,
    );

    assert.equal(
        await service.initWasmService(harness.loadModule),
        harness.module,
    );
});
