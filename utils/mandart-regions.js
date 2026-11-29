// ============================================================
// utils/mandart-regions.js
// ============================================================
//
// WHAT: Mathematical region definitions and transformations.
//
// WHY: Preserve Bruce H. Johnson's original MandArt mapping
//      system across discovery and exploration interfaces.
//
// REF: MandArtMap.png
//
// REQ: Apply to the quadratic Mandelbrot set (exponent 2).
// REQ: Preserve established region identifiers.
// REQ: Support positive and negative mathematical coordinates.
// REQ: Reject coordinates outside the map extent.
// REQ: Do not silently clamp out-of-range coordinates.
// REQ: Do not modify mathematical coordinates.
// REQ: Do not access the DOM.
//
// POLICY: Internal vertical boundaries belong to the right cell.
// POLICY: Internal horizontal boundaries belong to the cell
//         farther from the real axis.
// POLICY: The real axis belongs to positive row 01.
// POLICY: Include the outermost map boundaries.
//
// OBS: Boundary ownership is an explicit implementation
//      convention, not a historical mapping convention.
// OBS: The grid has exactly 48 columns and 40 rows,
//      giving 1,920 mathematically addressable regions.
// ============================================================

export const MANDART_REGION_GRID = Object.freeze({
    xMin: -2.25,
    xMax: 0.75,
    yMin: -1.25,
    yMax: 1.25,

    cellSize: 0.0625,

    primaryColumns: "ABCDEFGHIJKL",
    subcolumns: "abcd",

    columnCount: 48,
    rowsPerHemisphere: 20,
});

const GRID = MANDART_REGION_GRID;

// WHY: Preserve the original positive region identifiers
//      and support reflected negative region identifiers.

const REGION_PATTERN =
    /^([A-L])([a-d])(-?)(0[1-9]|1[0-9]|20)$/;

/**
 * Determine whether a region identifier is valid.
 *
 * @param {string} region - Mathematical region identifier.
 * @returns {boolean} Whether the identifier is valid.
 */
export function isValidRegion(region) {
    return (
        typeof region === "string" &&
        REGION_PATTERN.test(region)
    );
}

/**
 * Determine whether a point belongs to the map extent.
 *
 * @param {number} x - Mathematical real coordinate.
 * @param {number} y - Mathematical imaginary coordinate.
 * @returns {boolean} Whether the point is within the map.
 */
export function isWithinMapExtent(x, y) {
    return (
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        x >= GRID.xMin &&
        x <= GRID.xMax &&
        y >= GRID.yMin &&
        y <= GRID.yMax
    );
}

/**
 * Determine the mathematical region containing a point.
 *
 * @param {number} x - Mathematical real coordinate.
 * @param {number} y - Mathematical imaginary coordinate.
 * @param {number} exponent - Mathematical exponent.
 * @returns {string|null} Region identifier, if applicable.
 */
export function getRegionFromCoordinates(
    x,
    y,
    exponent = 2,
) {
    if (
        exponent !== 2 ||
        !isWithinMapExtent(x, y)
    ) {
        return null;
    }

    // WHY: Include the outermost right boundary in
    //      the final column.

    const column = Math.min(
        GRID.columnCount - 1,
        Math.floor(
            (x - GRID.xMin) / GRID.cellSize,
        ),
    );

    const primaryIndex = Math.floor(
        column / GRID.subcolumns.length,
    );

    const secondaryIndex =
        column % GRID.subcolumns.length;

    const primary =
        GRID.primaryColumns[primaryIndex];

    const secondary =
        GRID.subcolumns[secondaryIndex];

    // WHY: The upper and lower halves of the map
    //      use reflected mathematical regions.

    const row = Math.min(
        GRID.rowsPerHemisphere,
        Math.floor(
            Math.abs(y) / GRID.cellSize,
        ) + 1,
    );

    const sign = y < 0 ? "-" : "";

    const rowLabel =
        String(row).padStart(2, "0");

    return `${primary}${secondary}${sign}${rowLabel}`;
}

/**
 * Retrieve the mathematical boundaries of a region.
 *
 * OBS: These are geometric boundaries. Ownership of
 *      points on shared boundaries is determined by
 *      getRegionFromCoordinates().
 *
 * @param {string} region - Mathematical region identifier.
 * @returns {Object|null} Mathematical rectangle.
 */
export function getRegionBounds(region) {
    if (!isValidRegion(region)) {
        return null;
    }

    const [, primary, secondary, sign, rowText] =
        REGION_PATTERN.exec(region);

    const primaryIndex =
        GRID.primaryColumns.indexOf(primary);

    const secondaryIndex =
        GRID.subcolumns.indexOf(secondary);

    const column =
        primaryIndex * GRID.subcolumns.length +
        secondaryIndex;

    const row = Number(rowText);

    const xMin =
        GRID.xMin + column * GRID.cellSize;

    const xMax =
        xMin + GRID.cellSize;

    const nearAxis =
        (row - 1) * GRID.cellSize;

    const farFromAxis =
        row * GRID.cellSize;

    const yMin = sign === "-"
        ? -farFromAxis
        : nearAxis;

    const yMax = sign === "-"
        ? (nearAxis === 0 ? 0 : -nearAxis)
        : farFromAxis;

    return {
        xMin,
        xMax,
        yMin,
        yMax,
    };
}

/**
 * Retrieve the mathematical center of a region.
 *
 * @param {string} region - Mathematical region identifier.
 * @returns {Object|null} Mathematical center.
 */
export function getRegionCenter(region) {
    const bounds = getRegionBounds(region);

    if (!bounds) {
        return null;
    }

    return {
        x: (bounds.xMin + bounds.xMax) / 2,
        y: (bounds.yMin + bounds.yMax) / 2,
    };
}
