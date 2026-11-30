// ============================================================
// components/MandArtMap.js
// ============================================================
//
// WHAT: Interactive presentation of the original MandArt Map.
//
// WHY: Support artistic discovery by mathematical location
//      and provide a foundation for mathematical exploration.
//
// REF: MandArtMap.png
//
// REQ: Preserve Bruce H. Johnson's original map image.
// REQ: Preserve the original image aspect ratio.
// REQ: Use established mathematical coordinate utilities.
// REQ: Support responsive desktop, tablet, and phone layouts.
// REQ: Support pointer, touch, and keyboard region selection.
// REQ: Distinguish available and selected mathematical regions.
// REQ: Reject selections outside the mathematical plot.
// REQ: Never modify artwork geometry directly.
//
// OBS: Gallery mode selects mathematical regions.
// OBS: Explore mode selects mathematical coordinates.
// OBS: The caller owns application state and selection policy.
// OBS: This component does not fetch catalogs or invoke WASM.
// ============================================================

import {
  isValidRegion,
  getRegionFromCoordinates,
} from "../utils/mandart-regions.js";

import {
  MANDART_MAP_IMAGE,
  clientPointToMap,
  mapPointToMath,
  mathToMapPoint,
  getRegionMapRectangle,
} from "../utils/map-coordinates.js";

// === CONSTANTS ===

const SVG_NS = "http://www.w3.org/2000/svg";

const MAP = MANDART_MAP_IMAGE;

// WHY: Resolve the original map relative to this module.
//      Works locally and when deployed to GitHub Pages.
const MAP_IMAGE_URL = new URL(
  "../MandArtMap.png",
  import.meta.url,
).href;

// === DOM HELPERS ===

function createElement(tag, className) {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function createSvgElement(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);

  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }

  return element;
}

// === MAP COMPONENT ===

/**
 * Create an interactive MandArt map.
 *
 * @param {Object} [options]
 * @param {"gallery"|"explore"} [options.mode]
 * @param {Function} [options.onRegionSelect]
 * @param {Function} [options.onCoordinateSelect]
 *
 * @returns {Object} Map component and controller.
 */
export function createMandArtMap({
  mode = "gallery",
  onRegionSelect = () => {},
  onCoordinateSelect = () => {},
} = {}) {
  if (mode !== "gallery" && mode !== "explore") {
    throw new RangeError(`Unsupported map mode: ${mode}`);
  }

  // === COMPONENT STATE ===

  let regionCounts = new Map();
  let selectedRegion = null;
  let hoveredRegion = null;
  let marker = null;

  // === COMPONENT STRUCTURE ===

  const root = createElement("section", "mandart-map");
  root.setAttribute("aria-label", "MandArt mathematical map");

  const heading = createElement("h3", "mandart-map-heading");
  heading.textContent = mode === "gallery"
    ? "Discover by location"
    : "Explore mathematical space";

  root.appendChild(heading);

  const instructions = createElement(
    "p",
    "mandart-map-instructions",
  );

  instructions.textContent = mode === "gallery"
    ? "Select a highlighted region to discover artwork."
    : "Select a mathematical location on the map.";

  root.appendChild(instructions);

  // === ORIGINAL MAP IMAGE ===

  const viewport = createElement(
    "div",
    "mandart-map-viewport",
  );

  const image = createElement("img", "mandart-map-image");

  image.src = MAP_IMAGE_URL;
  image.alt = "Bruce H. Johnson's original MandArt mathematical region map";
  image.width = MAP.width;
  image.height = MAP.height;
  image.loading = "lazy";
  image.decoding = "async";
  image.draggable = false;

  viewport.appendChild(image);

  // === SVG OVERLAY ===

  // REQ: Use original image pixel coordinates.
  // WHY: Responsive scaling must preserve exact alignment
  //      between the image and the mathematical overlay.

  const overlay = createSvgElement("svg", {
    class: "mandart-map-overlay",
    viewBox: `0 0 ${MAP.width} ${MAP.height}`,
    preserveAspectRatio: "xMidYMid meet",
    "aria-hidden": "true",
    focusable: "false",
  });

  const availableLayer = createSvgElement("g");
  const selectionLayer = createSvgElement("g");
  const hoverLayer = createSvgElement("g");
  const markerLayer = createSvgElement("g");

  overlay.append(
    availableLayer,
    selectionLayer,
    hoverLayer,
    markerLayer,
  );

  viewport.appendChild(overlay);
  root.appendChild(viewport);

  // === LEGEND ===

  const legend = createElement("div", "mandart-map-legend");

  const availableLegend = createElement(
    "span",
    "mandart-map-legend-item",
  );

  const availableSwatch = createElement(
    "span",
    "mandart-map-swatch mandart-map-swatch-available",
  );

  availableSwatch.setAttribute("aria-hidden", "true");

  availableLegend.append(
    availableSwatch,
    document.createTextNode("Discoveries available"),
  );

  const selectedLegend = createElement(
    "span",
    "mandart-map-legend-item",
  );

  const selectedSwatch = createElement(
    "span",
    "mandart-map-swatch mandart-map-swatch-selected",
  );

  selectedSwatch.setAttribute("aria-hidden", "true");

  selectedLegend.append(
    selectedSwatch,
    document.createTextNode("Selected region"),
  );

  legend.append(availableLegend, selectedLegend);
  root.appendChild(legend);

  // === REGION CONTROLS ===

  // WHY: Individual mathematical cells can be very small
  //      on a phone. A native select provides an accessible
  //      alternative to direct map interaction.

  const controls = createElement(
    "div",
    "mandart-map-controls",
  );

  const regionLabel = createElement(
    "label",
    "mandart-map-region-label",
  );

  const labelText = document.createElement("span");
  labelText.textContent = "Region";

  const regionSelect = createElement(
    "select",
    "mandart-map-region-select",
  );

  regionLabel.append(labelText, regionSelect);

  const clearButton = createElement(
    "button",
    "mandart-map-clear",
  );

  clearButton.type = "button";
  clearButton.textContent = "Clear region";

  controls.append(regionLabel, clearButton);

  // OBS: Explore will use its existing coordinate inputs
  //      as the keyboard alternative to map point selection.
  controls.hidden = mode !== "gallery";

  root.appendChild(controls);

  // === SELECTION AND HOVER INFORMATION ===

  const status = createElement("p", "mandart-map-status");
  status.setAttribute("role", "status");

  const hoverStatus = createElement(
    "p",
    "mandart-map-hover-status",
  );

  // WHY: Avoid announcing every pointer movement.
  //      Committed selections use the separate live status.
  hoverStatus.setAttribute("aria-hidden", "true");

  root.append(status, hoverStatus);

  // === REGION HELPERS ===

  function describeRegion(region) {
    const count = regionCounts.get(region) ?? 0;
    const noun = count === 1 ? "discovery" : "discoveries";

    return `${region} — ${count} ${noun}`;
  }

  /**
   * Create an SVG rectangle using authoritative map geometry.
   */
  function createRegionRectangle(region, className) {
    const bounds = getRegionMapRectangle(region);

    if (!bounds) {
      return null;
    }

    return createSvgElement("rect", {
      ...bounds,
      class: className,
    });
  }

  // === OVERLAY RENDERING ===

  function renderAvailableRegions() {
    availableLayer.replaceChildren();

    for (const [region, count] of regionCounts) {
      if (count <= 0) {
        continue;
      }

      const rectangle = createRegionRectangle(
        region,
        "mandart-map-region-available",
      );

      if (rectangle) {
        availableLayer.appendChild(rectangle);
      }
    }
  }

  function renderSelectedRegion() {
    selectionLayer.replaceChildren();

    if (!selectedRegion) {
      return;
    }

    const rectangle = createRegionRectangle(
      selectedRegion,
      "mandart-map-region-selected",
    );

    if (rectangle) {
      selectionLayer.appendChild(rectangle);
    }
  }

  function renderHoveredRegion() {
    hoverLayer.replaceChildren();

    if (!hoveredRegion) {
      hoverStatus.textContent = "";
      return;
    }

    const rectangle = createRegionRectangle(
      hoveredRegion,
      "mandart-map-region-hovered",
    );

    if (rectangle) {
      hoverLayer.appendChild(rectangle);
    }

    hoverStatus.textContent = describeRegion(hoveredRegion);
  }

  function renderMarker() {
    markerLayer.replaceChildren();

    if (!marker) {
      return;
    }

    const point = mathToMapPoint(marker.x, marker.y);

    if (!point) {
      return;
    }

    // WHY: Use a crosshair rather than obscure the
    //      mathematical location with a large marker.

    const horizontal = createSvgElement("line", {
      x1: point.x - 15,
      y1: point.y,
      x2: point.x + 15,
      y2: point.y,
      class: "mandart-map-crosshair",
    });

    const vertical = createSvgElement("line", {
      x1: point.x,
      y1: point.y - 15,
      x2: point.x,
      y2: point.y + 15,
      class: "mandart-map-crosshair",
    });

    const circle = createSvgElement("circle", {
      cx: point.x,
      cy: point.y,
      r: 8,
      class: "mandart-map-marker",
    });

    markerLayer.append(horizontal, vertical, circle);
  }

  // === REGION SELECTOR ===

  function renderRegionOptions() {
    const fragment = document.createDocumentFragment();

    const allOption = document.createElement("option");

    allOption.value = "";
    allOption.textContent = "All regions";

    fragment.appendChild(allOption);

    const regions = new Set(regionCounts.keys());

    // REQ: Preserve a selected region when other filters
    //      reduce its available discovery count to zero.
    if (selectedRegion) {
      regions.add(selectedRegion);
    }

    for (const region of [...regions].sort()) {
      const count = regionCounts.get(region) ?? 0;

      const option = document.createElement("option");

      option.value = region;
      option.textContent = `${region} (${count})`;

      option.disabled =
        count === 0 && region !== selectedRegion;

      fragment.appendChild(option);
    }

    regionSelect.replaceChildren(fragment);
    regionSelect.value = selectedRegion ?? "";

    clearButton.disabled = selectedRegion === null;
  }

  function renderStatus() {
    if (mode === "explore") {
      status.textContent = marker
        ? `Location: ${marker.x}, ${marker.y}`
        : "No mathematical location selected.";

      return;
    }

    status.textContent = selectedRegion
      ? describeRegion(selectedRegion)
      : "All regions";
  }

  // === PUBLIC STATE UPDATES ===

  /**
   * Update available discovery counts.
   *
   * @param {Map<string, number>} counts
   */
  function setRegionCounts(counts) {
    regionCounts = new Map();

    for (const [region, count] of counts) {
      if (
        isValidRegion(region) &&
        Number.isInteger(count) &&
        count >= 0
      ) {
        regionCounts.set(region, count);
      }
    }

    renderAvailableRegions();
    renderRegionOptions();
    renderSelectedRegion();
    renderHoveredRegion();
    renderStatus();
  }

  /**
   * Synchronize the selected region without emitting an event.
   *
   * WHY: External state changes must not cause event loops.
   *
   * @param {string|null} region
   */
  function setSelectedRegion(region) {
    selectedRegion = isValidRegion(region)
      ? region
      : null;

    renderSelectedRegion();
    renderRegionOptions();
    renderStatus();
  }

  /**
   * Display a mathematical location marker.
   *
   * @param {Object|null} point - Mathematical {x, y}.
   */
  function setMarker(point) {
    marker = point && mathToMapPoint(point.x, point.y)
      ? { x: point.x, y: point.y }
      : null;

    renderMarker();
    renderStatus();
  }

  // === USER SELECTION ===

  function selectRegion(region) {
    if (region !== null && !isValidRegion(region)) {
      return;
    }

    if (
      region !== null &&
      (regionCounts.get(region) ?? 0) <= 0 &&
      region !== selectedRegion
    ) {
      return;
    }

    setSelectedRegion(region);
    onRegionSelect(region);
  }

  /**
   * Convert pointer coordinates to mathematical coordinates.
   */
  function getMathPoint(event) {
    const point = clientPointToMap(
      event.clientX,
      event.clientY,
      image.getBoundingClientRect(),
    );

    return point
      ? mapPointToMath(point.x, point.y)
      : null;
  }

  // === POINTER AND TOUCH INTERACTION ===

  viewport.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") {
      return;
    }

    const point = getMathPoint(event);

    const region = point
      ? getRegionFromCoordinates(point.x, point.y)
      : null;

    if (region === hoveredRegion) {
      return;
    }

    hoveredRegion = region;
    renderHoveredRegion();

    viewport.classList.toggle(
      "is-selectable",
      region !== null &&
        (
          mode === "explore" ||
          (regionCounts.get(region) ?? 0) > 0
        ),
    );
  });

  viewport.addEventListener("pointerleave", () => {
    hoveredRegion = null;
    renderHoveredRegion();
    viewport.classList.remove("is-selectable");
  });

  viewport.addEventListener("click", (event) => {
    const point = getMathPoint(event);

    if (!point) {
      return;
    }

    const region = getRegionFromCoordinates(
      point.x,
      point.y,
    );

    if (mode === "gallery") {
      selectRegion(region);
      return;
    }

    // REQ: Select a location only. The caller decides
    //      when to apply it to the mathematical inputs.
    setMarker(point);
    setSelectedRegion(region);

    onCoordinateSelect({
      ...point,
      region,
    });
  });

  // === KEYBOARD-ACCESSIBLE REGION CONTROLS ===

  regionSelect.addEventListener("change", () => {
    selectRegion(regionSelect.value || null);
  });

  clearButton.addEventListener("click", () => {
    selectRegion(null);
    regionSelect.focus();
  });

  // === INITIAL RENDER ===

  renderAvailableRegions();
  renderSelectedRegion();
  renderRegionOptions();
  renderStatus();

  return {
    element: root,
    setRegionCounts,
    setSelectedRegion,
    setMarker,
  };
}
