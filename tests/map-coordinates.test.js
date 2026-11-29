// ============================================================
// tests/map-coordinates.test.js
// ============================================================
//
// WHAT: Verify original MandArt Map image transformations.
//
// REQ: Preserve measured image geometry.
// REQ: Verify mathematical and image coordinate round trips.
// REQ: Verify all region overlay rectangles.
// REQ: Verify responsive mouse and touch transformations.
// REQ: Reject selections outside the mathematical plot.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import {
    MANDART_MAP_IMAGE,
    mathToMapPoint,
    mapPointToMath,
    getRegionMapRectangle,
    clientPointToMap,
} from "../utils/map-coordinates.js";

import {
    getRegionFromCoordinates,
} from "../utils/mandart-regions.js";

test("original map image dimensions are preserved", () => {
    assert.equal(MANDART_MAP_IMAGE.width, 1501);
    assert.equal(MANDART_MAP_IMAGE.height, 1301);
});

test("mathematical plot dimensions are consistent", () => {
    const map = MANDART_MAP_IMAGE;

    assert.equal(
        map.plotRight - map.plotLeft,
        map.plotWidth,
    );

    assert.equal(
        map.plotBottom - map.plotTop,
        map.plotHeight,
    );

    assert.equal(
        map.plotWidth / 48,
        map.pixelsPerCell,
    );

    assert.equal(
        map.plotHeight / 40,
        map.pixelsPerCell,
    );
});

test("mathematical origin maps to expected pixels", () => {
    assert.deepEqual(
        mathToMapPoint(0, 0),
        { x: 1100, y: 600 },
    );
});

test("upper-left corner maps correctly", () => {
    assert.deepEqual(
        mathToMapPoint(-2.25, 1.25),
        { x: 200, y: 100 },
    );
});

test("upper-right corner maps correctly", () => {
    assert.deepEqual(
        mathToMapPoint(0.75, 1.25),
        { x: 1400, y: 100 },
    );
});

test("lower-left corner maps correctly", () => {
    assert.deepEqual(
        mathToMapPoint(-2.25, -1.25),
        { x: 200, y: 1100 },
    );
});

test("lower-right corner maps correctly", () => {
    assert.deepEqual(
        mathToMapPoint(0.75, -1.25),
        { x: 1400, y: 1100 },
    );
});

test("map origin converts to mathematical origin", () => {
    assert.deepEqual(
        mapPointToMath(1100, 600),
        { x: 0, y: 0 },
    );
});

test("Db01 produces expected overlay rectangle", () => {
    assert.deepEqual(
        getRegionMapRectangle("Db01"),
        {
            x: 525,
            y: 575,
            width: 25,
            height: 25,
        },
    );
});

test("Db-01 produces reflected overlay rectangle", () => {
    assert.deepEqual(
        getRegionMapRectangle("Db-01"),
        {
            x: 525,
            y: 600,
            width: 25,
            height: 25,
        },
    );
});

test("invalid regions do not produce rectangles", () => {
    assert.equal(
        getRegionMapRectangle("invalid"),
        null,
    );
});

test("mathematical coordinates outside the map are rejected", () => {
    assert.equal(mathToMapPoint(-3, 0), null);
    assert.equal(mathToMapPoint(0, 2), null);
});

test("image margins are not mathematical space", () => {
    for (const [x, y] of [
        [199, 600],
        [1401, 600],
        [800, 99],
        [800, 1101],
    ]) {
        assert.equal(mapPointToMath(x, y), null);
    }
});

test("nonfinite image coordinates are rejected", () => {
    assert.equal(mapPointToMath(NaN, 600), null);
    assert.equal(mapPointToMath(800, Infinity), null);
});

test("mathematical coordinates round trip", () => {
    for (const [x, y] of [
        [0, 0],
        [-2.25, 1.25],
        [0.75, -1.25],
        [-1.40625, 0.03125],
        [-0.743643887037151, 0.13182590420533],
    ]) {
        const imagePoint = mathToMapPoint(x, y);

        const result = mapPointToMath(
            imagePoint.x,
            imagePoint.y,
        );

        // WHY: Image transformations use binary
        //      floating-point arithmetic.

        assert.ok(Math.abs(result.x - x) <= 1e-14);
        assert.ok(Math.abs(result.y - y) <= 1e-14);
    }
});

test("all region overlay centers resolve correctly", () => {
    let count = 0;

    for (const primary of "ABCDEFGHIJKL") {
        for (const secondary of "abcd") {
            for (const sign of ["", "-"]) {
                for (let row = 1; row <= 20; row++) {
                    const region =
                        primary +
                        secondary +
                        sign +
                        String(row).padStart(2, "0");

                    const rect =
                        getRegionMapRectangle(region);

                    const point = mapPointToMath(
                        rect.x + rect.width / 2,
                        rect.y + rect.height / 2,
                    );

                    assert.equal(
                        getRegionFromCoordinates(
                            point.x,
                            point.y,
                        ),
                        region,
                    );

                    count++;
                }
            }
        }
    }

    assert.equal(count, 1920);
});

test("client point conversion supports full-size images", () => {
    assert.deepEqual(
        clientPointToMap(1110, 620, {
            left: 10,
            top: 20,
            width: 1501,
            height: 1301,
        }),
        { x: 1100, y: 600 },
    );
});

test("client point conversion supports half-size images", () => {
    assert.deepEqual(
        clientPointToMap(560, 320, {
            left: 10,
            top: 20,
            width: 750.5,
            height: 650.5,
        }),
        { x: 1100, y: 600 },
    );
});

test("client point conversion supports quarter-size images", () => {
    assert.deepEqual(
        clientPointToMap(285, 170, {
            left: 10,
            top: 20,
            width: 375.25,
            height: 325.25,
        }),
        { x: 1100, y: 600 },
    );
});

test("client points outside displayed image are rejected", () => {
    const bounds = {
        left: 10,
        top: 20,
        width: 750.5,
        height: 650.5,
    };

    assert.equal(
        clientPointToMap(9, 100, bounds),
        null,
    );

    assert.equal(
        clientPointToMap(100, 19, bounds),
        null,
    );
});

test("invalid displayed image dimensions are rejected", () => {
    for (const width of [0, -1, NaN, Infinity]) {
        assert.equal(
            clientPointToMap(0, 0, {
                left: 0,
                top: 0,
                width,
                height: 100,
            }),
            null,
        );
    }
});
