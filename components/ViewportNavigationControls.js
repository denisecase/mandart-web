// ============================================================
// components/ViewportNavigationControls.js
// ============================================================
//
// WHAT: Direct mathematical viewport manipulation.
// WHY: Provide immediate spatial feedback independently
//      of mathematical computation time.
//
// REQ: Enable direct navigation only in Explore.
// REQ: Preserve ordinary scrolling in other workspaces.
// REQ: Reuse shared pointer gesture infrastructure.
// REQ: Preview movement without modifying committed state.
// REQ: Preserve intrinsic canvas dimensions.
// REQ: Commit related center coordinates atomically.
// REQ: Retain preview until replacement artwork is drawn.
// REQ: Cancel stale or incomplete interactions.
// REQ: Preserve artistic inputs and file identity.
// REQ: Do not directly request mathematical rendering.
//
// OBS: Existing shape-state subscriptions own rendering.
// OBS: Temporary CSS transformations do not modify pixels.
// ============================================================

import { createPointerGesture } from "../utils/gesture-pointer.js";

import { clientPointToRaster } from "../utils/gesture-coordinates.js";

import { panAndZoomViewport } from "../services/actions-viewport.js";

import {
  getShapeState,
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

import { subscribeToColorState } from "../state/state-color-inputs.js";

import { getFileState, subscribeToFileState } from "../state/state-file.js";

import { eventBus } from "../utils/event-bus.js";

// WHY: Prevent duplicate controllers and subscriptions.
const controllers = new WeakMap();

// === INTERACTION CONFIGURATION ===

// OBS: These are interaction preferences, not engine limits.

const WHEEL_ZOOM_SENSITIVITY = 0.002;
const WHEEL_SETTLE_MS = 180;

const MIN_GESTURE_FACTOR = 0.125;
const MAX_GESTURE_FACTOR = 8;

const MIN_PINCH_DISTANCE = 8;

/**
 * Initialize direct canvas navigation.
 */
export function initViewportNavigationControls() {
  const canvas = document.getElementById("canvas");

  const container = document.getElementById("canvasContainer");

  const exploreButton = document.getElementById("workspaceExplore");

  const instructions = document.getElementById(
    "viewportNavigationInstructions",
  );

  if (!canvas || !container || !exploreButton) {
    return null;
  }

  if (controllers.has(canvas)) {
    return controllers.get(canvas);
  }

  let enabled = false;
  let session = null;
  let pendingRender = false;
  let committing = false;

  let frameId = null;
  let pendingTransform = null;
  let wheelTimer = null;

  let lastRenderedShape = null;
  let lastRenderedFile = null;

  // === STATE COMPARISON ===

  /**
   * Compare complete mathematical inputs exactly.
   *
   * REQ: Preserve numerical precision and signed zero.
   */
  function sameShape(first, second) {
    return (
      first !== null &&
      second !== null &&
      Object.keys(first).every((key) => Object.is(first[key], second[key]))
    );
  }

  /**
   * Identify the currently loaded artwork.
   *
   * WHY: Ignore unrelated file metadata changes.
   */
  function getArtworkIdentity(file = getFileState()) {
    return {
      filename: file.currentFilename,
      source: file.source,
      json: file.lastLoadedJson,
    };
  }

  function sameArtwork(first, second) {
    return (
      first !== null &&
      second !== null &&
      first.filename === second.filename &&
      first.source === second.source &&
      first.json === second.json
    );
  }

  // === INTERACTION AVAILABILITY ===

  function canNavigate() {
    return (
      enabled &&
      !pendingRender &&
      container.getAttribute("aria-busy") === "false" &&
      sameShape(lastRenderedShape, getShapeState()) &&
      sameArtwork(lastRenderedFile, getArtworkIdentity())
    );
  }

  /**
   * Enable navigation only in the mathematical workspace.
   */
  function updateAvailability() {
    enabled = exploreButton.getAttribute("aria-pressed") === "true";

    canvas.classList.toggle("viewport-navigation-enabled", enabled);

    if (instructions) {
      instructions.hidden = !enabled;
    }

    if (!enabled) {
      cancelInteraction("workspace-changed");
    }
  }

  // === PRESENTATION ===

  function cancelScheduledFrame() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    pendingTransform = null;
  }

  function cancelWheelTimer() {
    if (wheelTimer !== null) {
      clearTimeout(wheelTimer);
      wheelTimer = null;
    }
  }

  /**
   * Restore the untransformed canvas presentation.
   */
  function clearPreview() {
    cancelScheduledFrame();
    cancelWheelTimer();

    canvas.style.removeProperty("transform");

    canvas.classList.remove(
      "viewport-panning",
      "viewport-zooming",
      "viewport-render-pending",
    );

    session = null;
    pendingRender = false;
  }

  /**
   * Constrain the magnification of a single interaction.
   *
   * WHY: Avoid extreme transient browser transformations.
   * OBS: Subsequent gestures can continue magnification.
   */
  function clampFactor(factor) {
    return Math.max(MIN_GESTURE_FACTOR, Math.min(MAX_GESTURE_FACTOR, factor));
  }

  /**
   * Preview a uniform scale and translation.
   *
   * OBS: CSS transform order applies scaling first.
   * OBS: Transform origin is the displayed image origin.
   * OBS: Intrinsic canvas dimensions remain unchanged.
   */
  function previewTransform(transform) {
    const { factor, x, y } = transform;

    canvas.classList.toggle("viewport-panning", x !== 0 || y !== 0);

    canvas.classList.toggle("viewport-zooming", factor !== 1);

    canvas.style.transform = `translate(${x}px, ${y}px) scale(${factor})`;
  }

  /**
   * Schedule at most one presentation update per frame.
   */
  function schedulePreview(transform) {
    pendingTransform = { ...transform };

    if (frameId !== null) {
      return;
    }

    frameId = requestAnimationFrame(() => {
      frameId = null;

      const transform = pendingTransform;
      pendingTransform = null;

      if (session && transform) {
        previewTransform(transform);
      }
    });
  }

  // === SPATIAL INTERACTION SESSION ===

  /**
   * Capture the untransformed image coordinate system.
   *
   * REQ: Never derive anchors from transformed bounds.
   */
  function beginSession(mode) {
    const bounds = canvas.getBoundingClientRect();

    if (bounds.width <= 0 || bounds.height <= 0) {
      return false;
    }

    session = {
      mode,

      shape: getShapeState(),
      file: getArtworkIdentity(),

      bounds: {
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
      },

      intrinsic: {
        width: canvas.width,
        height: canvas.height,
      },

      // Uniform affine transformation in display coordinates.
      transform: {
        factor: 1,
        x: 0,
        y: 0,
      },

      reference: null,
    };

    return true;
  }

  /**
   * Express a browser client point in original image-local
   * display coordinates.
   */
  function toLocal(point) {
    return {
      x: point.x - session.bounds.left,
      y: point.y - session.bounds.top,
    };
  }

  /**
   * Calculate the midpoint and separation of active pointers.
   */
  function pointerGeometry(pointers) {
    const first = toLocal(pointers[0].current);

    if (pointers.length === 1) {
      return {
        midpoint: first,
        distance: null,
      };
    }

    const second = toLocal(pointers[1].current);

    return {
      midpoint: {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
      },

      distance: Math.max(
        MIN_PINCH_DISTANCE,
        Math.hypot(second.x - first.x, second.y - first.y),
      ),
    };
  }

  /**
   * Establish a new pointer reference without resetting the
   * accumulated image transformation.
   *
   * WHY: Adding or removing a finger must not jump or snap
   *      the artwork to a new position.
   */
  function rebasePointers(pointers) {
    if (!session || pointers.length === 0) {
      return;
    }

    session.reference = {
      ...pointerGeometry(pointers),

      transform: {
        ...session.transform,
      },
    };
  }

  /**
   * Compose a new anchored transformation with an existing
   * image transformation.
   *
   * REQ: Preserve the reference point beneath the interaction.
   */
  function composeTransform(base, start, end, requestedFactor) {
    const factor = clampFactor(base.factor * requestedFactor);

    const relativeFactor = factor / base.factor;

    return {
      factor,

      x: end.x + relativeFactor * (base.x - start.x),

      y: end.y + relativeFactor * (base.y - start.y),
    };
  }

  /**
   * Calculate combined pointer translation and magnification.
   */
  function updatePointerTransform(pointers) {
    if (!session?.reference || pointers.length === 0) {
      return;
    }

    const reference = session.reference;
    const current = pointerGeometry(pointers);

    const relativeFactor =
      reference.distance !== null && current.distance !== null
        ? current.distance / reference.distance
        : 1;

    session.transform = composeTransform(
      reference.transform,
      reference.midpoint,
      current.midpoint,
      relativeFactor,
    );

    schedulePreview(session.transform);
  }

  // === POINTER GESTURE ===

  const gesture = createPointerGesture(canvas, {
    maxPointers: 2,
    movementThreshold: 4,

    canStart: (event) => {
      if (session?.mode === "pointer") {
        // REQ: Do not combine unrelated mouse and touch input.
        return (
          event.pointerType === "touch" &&
          gesture
            .getSnapshot()
            .pointers.every((pointer) => pointer.type === "touch")
        );
      }

      return !session && canNavigate();
    },

    onStart: ({ pointers }) => {
      if (!beginSession("pointer")) {
        gesture.cancel("invalid-display");
        return;
      }

      rebasePointers(pointers);
    },

    onMove: ({ pointers }) => {
      if (session?.mode === "pointer") {
        updatePointerTransform(pointers);
      }
    },

    onPointersChanged: ({ pointers, changedPointer, activated }, reason) => {
      if (session?.mode !== "pointer") {
        return;
      }

      if (reason === "added") {
        // WHY: Include any outstanding movement of the
        //      original finger before establishing a
        //      new two-finger reference.
        if (activated) {
          updatePointerTransform(
            pointers.filter((pointer) => pointer.id !== changedPointer.id),
          );
        }
      } else if (reason === "removed") {
        // REQ: Include the departing pointer's final
        //      position before transitioning to one finger.
        if (activated) {
          updatePointerTransform([...pointers, changedPointer]);
        }
      }

      rebasePointers(pointers);
    },

    onEnd: ({ activated, pointers }) => {
      if (!session || !activated) {
        clearPreview();
        return;
      }

      updatePointerTransform(pointers);

      completeNavigation();
    },

    onCancel: clearPreview,
  });

  /**
   * Cancel without committing mathematical changes.
   */
  function cancelInteraction(reason = "cancelled") {
    gesture.cancel(reason);
    clearPreview();
  }

  /**
   * Commit the complete accumulated image transformation.
   *
   * WHY: Any uniform scale and translation can be represented
   *      as a magnification factor and two corresponding
   *      raster anchors.
   */
  function completeNavigation() {
    if (
      !session ||
      !sameShape(session.shape, getShapeState()) ||
      !sameArtwork(session.file, getArtworkIdentity())
    ) {
      clearPreview();
      return;
    }

    cancelScheduledFrame();
    cancelWheelTimer();

    const reference = session.shape;
    const { factor, x, y } = session.transform;

    if (factor === 1 && x === 0 && y === 0) {
      clearPreview();
      return;
    }

    // Map the original image origin to its transformed
    // destination using the existing raster convention.
    const origin = {
      x: session.bounds.left,
      y: session.bounds.top,
    };

    const destination = {
      x: origin.x + x,
      y: origin.y + y,
    };

    const startAnchor = clientPointToRaster(
      origin,
      session.bounds,
      session.intrinsic,
    );

    const endAnchor = clientPointToRaster(
      destination,
      session.bounds,
      session.intrinsic,
    );

    // REQ: Retain the final presentation until rendering.
    previewTransform(session.transform);

    session = null;
    pendingRender = true;

    canvas.classList.remove("viewport-panning", "viewport-zooming");

    canvas.classList.add("viewport-render-pending");

    committing = true;

    let success;

    try {
      success = panAndZoomViewport(factor, startAnchor, endAnchor);
    } finally {
      committing = false;
    }

    // WHY: No-op or rejected state changes do not
    //      necessarily produce a rendering notification.
    if (!success || sameShape(reference, getShapeState())) {
      clearPreview();
    }
  }

  // === WHEEL AND TRACKPAD ZOOM ===

  /**
   * Normalize wheel displacement to approximate CSS pixels.
   *
   * OBS: WheelEvent supports pixel, line, and page units.
   */
  function normalizeWheelDelta(event) {
    const mode = event.deltaMode;

    switch (mode) {
      case 1:
        return event.deltaY * 16;

      case 2:
        return event.deltaY * session.bounds.height;

      default:
        return event.deltaY;
    }
  }

  /**
   * Determine whether the pointer is inside the original
   * displayed image, including while a preview is transformed.
   */
  function isInsideImage(event, bounds) {
    return (
      event.clientX >= bounds.left &&
      event.clientX <= bounds.left + bounds.width &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.top + bounds.height
    );
  }

  /**
   * Preview wheel zoom around the current pointer.
   *
   * REQ: Accumulate successive wheel events into one
   *      mathematical transaction.
   * REQ: Preserve the point beneath the cursor.
   */
  function handleWheel(event) {
    if (!enabled) {
      return;
    }

    // Preserve explicit browser-level zoom shortcuts.
    if (event.ctrlKey || event.metaKey) {
      return;
    }

    const bounds = session?.bounds ?? canvas.getBoundingClientRect();

    if (
      !isInsideImage(event, bounds) ||
      !Number.isFinite(event.deltaY) ||
      event.deltaY === 0
    ) {
      return;
    }

    // WHY: Do not scroll the page when a wheel interaction
    //      is reserved for mathematical exploration.
    if (event.cancelable) {
      event.preventDefault();
    }

    if (session && session.mode !== "wheel") {
      return;
    }

    if (!session) {
      if (!canNavigate() || !beginSession("wheel")) {
        return;
      }
    }

    const delta = normalizeWheelDelta(event);

    const exponent = Math.max(-2, Math.min(2, -delta * WHEEL_ZOOM_SENSITIVITY));

    const requestedFactor = Math.exp(exponent);

    const anchor = toLocal({
      x: event.clientX,
      y: event.clientY,
    });

    session.transform = composeTransform(
      session.transform,
      anchor,
      anchor,
      requestedFactor,
    );

    schedulePreview(session.transform);

    // WHY: Wheel events have no explicit completion event.
    //      A short inactivity interval groups related input.
    cancelWheelTimer();

    wheelTimer = setTimeout(() => {
      wheelTimer = null;

      if (session?.mode === "wheel") {
        completeNavigation();
      }
    }, WHEEL_SETTLE_MS);
  }

  // === RENDERING LIFECYCLE ===

  /**
   * Synchronize the preview with the accepted artwork.
   */
  const unsubscribeRendered = eventBus.subscribe(
    "artwork-rendered",
    ({ shape }) => {
      lastRenderedShape = shape;
      lastRenderedFile = getArtworkIdentity();

      // REQ: Remove CSS translation before the next paint.
      cancelInteraction("artwork-rendered");
    },
  );

  const unsubscribeSettled = eventBus.subscribe(
    "artwork-render-settled",
    () => {
      // WHY: Clear retained previews even when rendering fails.
      if (pendingRender) {
        clearPreview();
      }
    },
  );

  // === EXTERNAL STATE CHANGES ===

  const unsubscribeShape = subscribeToShapeState(() => {
    if (!committing) {
      cancelInteraction("shape-changed");
    }
  });

  const unsubscribeColor = subscribeToColorState(() => {
    cancelInteraction("color-changed");
  });

  const unsubscribeFile = subscribeToFileState((file) => {
    if (session && !sameArtwork(session.file, getArtworkIdentity(file))) {
      cancelInteraction("artwork-changed");
    }

    if (
      pendingRender &&
      !sameArtwork(lastRenderedFile, getArtworkIdentity(file))
    ) {
      cancelInteraction("artwork-changed");
    }
  });

  const unsubscribeWorkspace = eventBus.subscribe(
    "workspace-changed",
    updateAvailability,
  );

  // === CANCELLATION EVENTS ===

  function handleEscape(event) {
    if (event.key === "Escape" && session !== null) {
      event.preventDefault();
      cancelInteraction("escape");
    }
  }

  function handleVisibilityChange() {
    if (document.hidden && session !== null) {
      cancelInteraction("document-hidden");
    }
  }

  function handleWindowBlur() {
    if (session !== null) {
      cancelInteraction("window-blur");
    }
  }

  function handleResize() {
    if (session !== null) {
      cancelInteraction("display-resized");
    }
  }

  function handleScroll() {
    if (session !== null) {
      cancelInteraction("display-scrolled");
    }
  }

  // WHY: Listen on the stationary container because the
  //      canvas itself moves and scales during previews.
  // REQ: Explicitly permit default wheel-event cancellation.
  container.addEventListener("wheel", handleWheel, { passive: false });

  document.addEventListener("keydown", handleEscape);

  document.addEventListener("visibilitychange", handleVisibilityChange);

  window.addEventListener("blur", handleWindowBlur);
  window.addEventListener("resize", handleResize);
  window.addEventListener("scroll", handleScroll, true);

  // === CONTROLLER LIFECYCLE ===

  const controller = {
    cancel: cancelInteraction,

    dispose() {
      gesture.dispose();
      clearPreview();

      unsubscribeRendered();
      unsubscribeSettled();
      unsubscribeShape();
      unsubscribeColor();
      unsubscribeFile();
      unsubscribeWorkspace();

      container.removeEventListener("wheel", handleWheel);

      document.removeEventListener("keydown", handleEscape);

      document.removeEventListener("visibilitychange", handleVisibilityChange);

      window.removeEventListener("blur", handleWindowBlur);

      window.removeEventListener("resize", handleResize);

      window.removeEventListener("scroll", handleScroll, true);

      canvas.classList.remove("viewport-navigation-enabled");

      if (instructions) {
        instructions.hidden = true;
      }

      controllers.delete(canvas);
    },
  };

  controllers.set(canvas, controller);

  updateAvailability();

  return controller;
}
