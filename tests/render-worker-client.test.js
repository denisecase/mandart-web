// tests/render-worker-client.test.js
//
// WHAT: Verify rendering worker coordination.
// WHY: Prevent rendering backlogs during interactive coloring.
//
// REQ: Reuse a persistent worker.
// REQ: Preserve mathematical and artistic inputs.
// REQ: Resolve superseded requests.
// REQ: Release outstanding requests following failure or disposal.

import test from "node:test";
import assert from "node:assert/strict";

import {
    createRenderWorkerClient,
} from "../services/render-worker-client.js";

/**
 * Minimal browser Worker substitute.
 */
class FakeWorker {
    constructor() {
        this.messages = [];
        this.listeners = new Map();
        this.terminated = false;
    }

    addEventListener(name, callback) {
        this.listeners.set(name, callback);
    }

    postMessage(message) {
        this.messages.push(structuredClone(message));
    }

    emit(name, event) {
        this.listeners.get(name)?.(event);
    }

    respond(requestId, image = makeImage()) {
        this.emit("message", {
            data: {
                requestId,
                success: true,
                image,
            },
        });
    }

    terminate() {
        this.terminated = true;
    }
}

function makeShape() {
    return {
        image_width: 2,
        image_height: 1,
        x_center: -0.123456789012345,
    };
}

function makeColor(red = 255) {
    return {
        n_colors: 1,
        colors: [[red, 0, 0]],
    };
}

function makeImage() {
    return {
        width: 2,
        height: 1,
        data: new Uint8ClampedArray([
            255, 0, 0, 255,
            0, 0, 0, 255,
        ]),
    };
}

test("client creates its worker lazily", () => {
    let creations = 0;

    const client = createRenderWorkerClient(() => {
        creations++;
        return new FakeWorker();
    });

    assert.equal(creations, 0);

    client.dispose();
});

test("client sends mathematical and artistic inputs unchanged", async () => {
    const worker = new FakeWorker();

    const client = createRenderWorkerClient(() => worker);

    const shape = makeShape();
    const color = makeColor();

    const result = client.render(shape, color);

    assert.equal(worker.messages.length, 1);

    const request = worker.messages[0];

    assert.deepEqual(request.shapeInputs, shape);
    assert.deepEqual(request.colorInputs, color);

    worker.respond(request.requestId);

    assert.deepEqual(await result, makeImage());

    client.dispose();
});

test("client reuses one worker across requests", async () => {
    const worker = new FakeWorker();
    let creations = 0;

    const client = createRenderWorkerClient(() => {
        creations++;
        return worker;
    });

    const first = client.render(makeShape(), makeColor());

    worker.respond(worker.messages[0].requestId);
    await first;

    const second = client.render(makeShape(), makeColor(100));

    worker.respond(worker.messages[1].requestId);
    await second;

    assert.equal(creations, 1);

    client.dispose();
});

test("client allows only one active request", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const first = client.render(makeShape(), makeColor());
    const second = client.render(makeShape(), makeColor(100));

    assert.equal(worker.messages.length, 1);

    worker.respond(worker.messages[0].requestId);
    await first;

    assert.equal(worker.messages.length, 2);

    worker.respond(worker.messages[1].requestId);
    await second;

    client.dispose();
});

test("client replaces obsolete pending rendering requests", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const first = client.render(makeShape(), makeColor(255));
    const obsolete = client.render(makeShape(), makeColor(100));
    const latest = client.render(makeShape(), makeColor(50));

    assert.equal(await obsolete, null);
    assert.equal(worker.messages.length, 1);

    worker.respond(worker.messages[0].requestId);
    await first;

    assert.equal(worker.messages.length, 2);

    assert.deepEqual(
        worker.messages[1].colorInputs,
        makeColor(50)
    );

    worker.respond(worker.messages[1].requestId);
    assert.deepEqual(await latest, makeImage());

    client.dispose();
});

test("client snapshots pending inputs before dispatch", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const first = client.render(makeShape(), makeColor());

    const color = makeColor(100);
    const second = client.render(makeShape(), color);

    color.colors[0][0] = 200;

    worker.respond(worker.messages[0].requestId);
    await first;

    assert.deepEqual(
        worker.messages[1].colorInputs,
        makeColor(100)
    );

    worker.respond(worker.messages[1].requestId);
    await second;

    client.dispose();
});

test("client preserves transferred image data", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const result = client.render(makeShape(), makeColor());
    const image = makeImage();

    worker.respond(worker.messages[0].requestId, image);

    const received = await result;

    assert.equal(received.data, image.data);

    client.dispose();
});

test("client ignores unrelated response identifiers", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const result = client.render(makeShape(), makeColor());

    worker.respond(999);

    const image = makeImage();

    worker.respond(worker.messages[0].requestId, image);

    assert.equal(await result, image);

    client.dispose();
});

test("client resolves unsuccessful rendering with null", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const result = client.render(makeShape(), makeColor());

    worker.emit("message", {
        data: {
            requestId: worker.messages[0].requestId,
            success: false,
            error: "Engine error",
        },
    });

    assert.equal(await result, null);

    client.dispose();
});

test("client resolves outstanding requests after worker failure", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const first = client.render(makeShape(), makeColor());
    const second = client.render(makeShape(), makeColor(100));

    worker.emit("error", {
        message: "Worker failed",
    });

    assert.equal(await first, null);
    assert.equal(await second, null);
    assert.equal(worker.terminated, true);
});

test("client releases outstanding requests during disposal", async () => {
    const worker = new FakeWorker();
    const client = createRenderWorkerClient(() => worker);

    const first = client.render(makeShape(), makeColor());
    const second = client.render(makeShape(), makeColor(100));

    client.dispose();

    assert.equal(await first, null);
    assert.equal(await second, null);
    assert.equal(worker.terminated, true);
});

test("client supports reinitialization after disposal", async () => {
    const workers = [];

    const client = createRenderWorkerClient(() => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker;
    });

    const first = client.render(makeShape(), makeColor());

    client.dispose();

    assert.equal(await first, null);

    const second = client.render(makeShape(), makeColor());

    assert.equal(workers.length, 2);

    workers[1].respond(workers[1].messages[0].requestId);

    assert.deepEqual(await second, makeImage());

    client.dispose();
});

test("client handles worker creation failure", async () => {
    const client = createRenderWorkerClient(() => {
        throw new Error("Worker unavailable");
    });

    assert.equal(
        await client.render(makeShape(), makeColor()),
        null
    );

    client.dispose();
});
