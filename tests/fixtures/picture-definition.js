// ============================================================
// tests/fixtures/picture-definition.js
// ============================================================
//
// WHAT: Deterministic portable MandArt picture definition.
// WHY: Share valid artwork inputs among storage and model tests.
// REQ: Do not depend on browser APIs or testing frameworks.
// ============================================================

export function createPictureDefinition(overrides = {}) {
  function hue(num, r, g, b) {
    return {
      id: `test-hue-${num}`,
      num,
      r,
      g,
      b,

      color: {
        red: r / 255,
        green: g / 255,
        blue: b / 255,
      },
    };
  }

  return {
    id: "test-artwork",

    imageWidth: 240,
    imageHeight: 200,

    xCenter: -0.75,
    yCenter: 0,

    scale: 90,
    theta: 0,

    iterationsMax: 300,
    rSqLimit: 400,

    mandPowerReal: 2,
    dFIterMin: 0,

    nBlocks: 30,
    spacingColorFar: 5,
    spacingColorNear: 15,
    yY: 0,

    nImage: 0,
    leftNumber: 1,

    mandColor: [0, 0, 0],

    huesOptimizedForPrinter: [],
    huesEstimatedPrintPreview: [],

    hues: [
      hue(1, 255, 0, 0),
      hue(2, 0, 255, 0),
      hue(3, 0, 0, 255),
    ],

    ...overrides,
  };
}