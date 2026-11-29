// ============================================================
// utils/map-coordinates.js
// ============================================================
//
// WHAT: Coordinate transformations for the original MandArt Map.
//
// WHY: Display mathematical locations and interactive overlays
//      without modifying Bruce H. Johnson's original image.
//
// REF: MandArtMap.png
//
// REQ: Preserve the original map image and aspect ratio.
// REQ: Distinguish image margins from mathematical space.
// REQ: Support reversible coordinate transformations.
// REQ: Support responsive image presentation.
// REQ: Reject selections outside the mathematical plot.
// REQ: Do not round mathematical coordinates.
// REQ: Do not access the DOM.
//
// OBS: Image dimensions and plot boundaries were measured
//      from the original 1501 x 1301 pixel MandArtMap.png.
// ============================================================

import {
    MANDART_REGION_GRID,
    isWithinMapExtent,
    getRegionBounds,
} from "./mandart-regions.js";

const GRID = MANDART_REGION_GRID;

export const MANDART_MAP_IMAGE = Object.freeze({
    width: 1501,
    height: 1301,

    plotLeft: 200,
    plotRight: 1400,

    plotTop: 100,
    plotBottom: 1100,

    plotWidth: 1200,
    plotHeight: 1000,

    pixelsPerUnit: 400,
    pixelsPerCell: 25,
});

const MAP = MANDART_MAP_IMAGE;

/**
 * Convert mathematical coordinates to original image
 * pixel coordinates.
 *
 * @param {number} x - Mathematical real coordinate.
 * @param {number} y - Mathematical imaginary coordinate.
 * @returns {Object|null} Image point.
 */
export function mathToMapPoint(x, y) {
    if (!isWithinMapExtent(x, y)) {
        return null;
    }

    return {
        x: MAP.plotLeft +
            (x - GRID.xMin) * MAP.pixelsPerUnit,

        y: MAP.plotTop +
            (GRID.yMax - y) * MAP.pixelsPerUnit,
    };
}

/**
 * Convert original image pixel coordinates to mathematical
 * coordinates.
 *
 * REQ: Reject image margins and label areas.
 *
 * @param {number} x - Original image horizontal coordinate.
 * @param {number} y - Original image vertical coordinate.
 * @returns {Object|null} Mathematical point.
 */
export function mapPointToMath(x, y) {
    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < MAP.plotLeft ||
        x > MAP.plotRight ||
        y < MAP.plotTop ||
        y > MAP.plotBottom
    ) {
        return null;
    }

    return {
        x: GRID.xMin +
            (x - MAP.plotLeft) / MAP.pixelsPerUnit,

        y: GRID.yMax -
            (y - MAP.plotTop) / MAP.pixelsPerUnit,
    };
}

/**
 * Retrieve a region's rectangle in original image pixels.
 *
 * WHY: SVG overlays use image coordinates with
 *      the origin at the upper-left corner.
 *
 * @param {string} region - Mathematical region identifier.
 * @returns {Object|null} Image rectangle.
 */
export function getRegionMapRectangle(region) {
    const bounds = getRegionBounds(region);

    if (!bounds) {
        return null;
    }

    const upperLeft = mathToMapPoint(
        bounds.xMin,
        bounds.yMax,
    );

    return {
        x: upperLeft.x,
        y: upperLeft.y,
        width: MAP.pixelsPerCell,
        height: MAP.pixelsPerCell,
    };
}

/**
 * Convert a browser client point to original image pixels.
 *
 * WHY: The displayed image can be smaller than its
 *      original resolution on mobile and tablet screens.
 *
 * REQ: Supply the actual displayed image bounds,
 *      not a surrounding letterboxed container.
 *
 * @param {number} clientX - Browser client X coordinate.
 * @param {number} clientY - Browser client Y coordinate.
 * @param {Object} bounds - Displayed image bounding rectangle.
 * @returns {Object|null} Original image point.
 */
export function clientPointToMap(
    clientX,
    clientY,
    bounds,
) {
    if (
        !bounds ||
        ![
            clientX,
            clientY,
            bounds.left,
            bounds.top,
            bounds.width,
            bounds.height,
        ].every(Number.isFinite) ||
        bounds.width <= 0 ||
        bounds.height <= 0
    ) {
        return null;
    }

    const relativeX = clientX - bounds.left;
    const relativeY = clientY - bounds.top;

    if (
        relativeX < 0 ||
        relativeX > bounds.width ||
        relativeY < 0 ||
        relativeY > bounds.height
    ) {
        return null;
    }

    return {
        x: relativeX / bounds.width * MAP.width,

        y: relativeY / bounds.height * MAP.height,
    };
}
