// ============================================================
// tests/mandart-regions.test.js
// ============================================================
//
// WHAT: Verify Bruce H. Johnson's mathematical mapping system.
//
// REQ: Verify map extents and region identifiers.
// REQ: Verify explicit boundary ownership.
// REQ: Verify upper and lower hemisphere reflection.
// REQ: Verify all 1920 region center round trips.
// REQ: Reject invalid coordinates and unsupported exponents.
//
// RUN: npm test
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import {
    MANDART_REGION_GRID,
    isValidRegion,
    isWithinMapExtent,
    getRegionFromCoordinates,
    getRegionBounds,
    getRegionCenter,
} from "../utils/mandart-regions.js";

test("map contains 1920 mathematical regions", () => {
    const grid = MANDART_REGION_GRID;

    assert.equal(
        grid.columnCount * grid.rowsPerHemisphere * 2,
        1920,
    );
});

test("positive region identifiers are recognized", () => {
    for (const region of [
        "Aa01",
        "Db01",
        "Ga03",
        "Ld20",
    ]) {
        assert.equal(isValidRegion(region), true);
    }
});

test("negative region identifiers are recognized", () => {
    for (const region of [
        "Aa-01",
        "Db-01",
        "Ga-03",
        "Ld-20",
    ]) {
        assert.equal(isValidRegion(region), true);
    }
});

test("invalid region identifiers are rejected", () => {
    for (const region of [
        "",
        null,
        "Aa00",
        "Aa-00",
        "Aa21",
        "Aa-21",
        "Ma01",
        "Ae01",
        "Db1",
        "DbError2_90268339044",
    ]) {
        assert.equal(isValidRegion(region), false);
    }
});

test("Db01 has the expected mathematical boundaries", () => {
    assert.deepEqual(
        getRegionBounds("Db01"),
        {
            xMin: -1.4375,
            xMax: -1.375,
            yMin: 0,
            yMax: 0.0625,
        },
    );
});

test("Db-01 reflects the positive region", () => {
    assert.deepEqual(
        getRegionBounds("Db-01"),
        {
            xMin: -1.4375,
            xMax: -1.375,
            yMin: -0.0625,
            yMax: 0,
        },
    );
});

test("Db01 has the expected mathematical center", () => {
    assert.deepEqual(
        getRegionCenter("Db01"),
        {
            x: -1.40625,
            y: 0.03125,
        },
    );
});

test("mathematical center resolves to Db01", () => {
    assert.equal(
        getRegionFromCoordinates(-1.40625, 0.03125),
        "Db01",
    );
});

test("reflected center resolves to Db-01", () => {
    assert.equal(
        getRegionFromCoordinates(-1.40625, -0.03125),
        "Db-01",
    );
});

test("upper-left map corner belongs to Aa20", () => {
    assert.equal(
        getRegionFromCoordinates(-2.25, 1.25),
        "Aa20",
    );
});

test("upper-right map corner belongs to Ld20", () => {
    assert.equal(
        getRegionFromCoordinates(0.75, 1.25),
        "Ld20",
    );
});

test("lower-left map corner belongs to Aa-20", () => {
    assert.equal(
        getRegionFromCoordinates(-2.25, -1.25),
        "Aa-20",
    );
});

test("lower-right map corner belongs to Ld-20", () => {
    assert.equal(
        getRegionFromCoordinates(0.75, -1.25),
        "Ld-20",
    );
});

test("internal vertical boundaries belong to the right cell", () => {
    assert.equal(
        getRegionFromCoordinates(-1.4375, 0.03125),
        "Db01",
    );
});

test("positive horizontal boundaries belong farther from axis", () => {
    assert.equal(
        getRegionFromCoordinates(-1.40625, 0.0625),
        "Db02",
    );
});

test("negative horizontal boundaries belong farther from axis", () => {
    assert.equal(
        getRegionFromCoordinates(-1.40625, -0.0625),
        "Db-02",
    );
});

test("real axis belongs to positive row 01", () => {
    assert.equal(
        getRegionFromCoordinates(-1.40625, 0),
        "Db01",
    );

    assert.equal(
        getRegionFromCoordinates(-1.40625, -0),
        "Db01",
    );
});

test("all map boundaries are included", () => {
    assert.equal(isWithinMapExtent(-2.25, 1.25), true);
    assert.equal(isWithinMapExtent(0.75, -1.25), true);
});

test("coordinates outside the map are rejected", () => {
    for (const [x, y] of [
        [-2.2501, 0],
        [0.7501, 0],
        [0, 1.2501],
        [0, -1.2501],
    ]) {
        assert.equal(
            getRegionFromCoordinates(x, y),
            null,
        );
    }
});

test("nonfinite and nonnumeric coordinates are rejected", () => {
    for (const value of [
        NaN,
        Infinity,
        -Infinity,
        null,
        undefined,
        "0",
    ]) {
        assert.equal(
            getRegionFromCoordinates(value, 0),
            null,
        );

        assert.equal(
            getRegionFromCoordinates(0, value),
            null,
        );
    }
});

test("other mathematical exponents are not mapped", () => {
    for (const exponent of [-2, 0, 1, 3, 4]) {
        assert.equal(
            getRegionFromCoordinates(0, 0, exponent),
            null,
        );
    }
});

test("invalid regions do not produce mathematical bounds", () => {
    assert.equal(getRegionBounds("invalid"), null);
    assert.equal(getRegionCenter("invalid"), null);
});

test("all 1920 region centers round trip", () => {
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

                    const center =
                        getRegionCenter(region);

                    assert.equal(
                        getRegionFromCoordinates(
                            center.x,
                            center.y,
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
