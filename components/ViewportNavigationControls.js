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

import {
  createPointerGesture,
} from "../utils/gesture-pointer.js";

import {
  scaleDisplacement,
} from "../utils/gesture-coordinates.js";

import {
  dragViewport,
} from "../services/actions-viewport.js";

import {
  getShapeState,
  subscribeToShapeState,
} from "../state/state-shape-inputs.js";

import {
  subscribeToColorState,
} from "../state/state-color-inputs.js";

import {
  getFileState,
  subscribeToFileState,
} from "../state/state-file.js";

import { eventBus } from "../utils/event-bus.js";

// WHY: Prevent duplicate controllers and subscriptions.
const controllers = new WeakMap();

/**
 * Initialize direct canvas navigation.
 */
export function initViewportNavigationControls() {
  const canvas = document.getElementById("canvas");

  const container = document.getElementById(
    "canvasContainer",
  );

  const exploreButton = document.getElementById(
    "workspaceExplore",
  );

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
  let pendingDelta = null;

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
      Object.keys(first).every(
        (key) => Object.is(first[key], second[key]),
      )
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
    enabled =
      exploreButton.getAttribute("aria-pressed") === "true";

    canvas.classList.toggle(
      "viewport-navigation-enabled",
      enabled,
    );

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

    pendingDelta = null;
  }

  /**
   * Restore the untransformed canvas presentation.
   */
  function clearPreview() {
    cancelScheduledFrame();

    canvas.style.removeProperty("transform");

    canvas.classList.remove(
      "viewport-panning",
      "viewport-render-pending",
    );

    session = null;
    pendingRender = false;
  }

  /**
   * Translate the displayed canvas without changing pixels.
   *
   * OBS: Displacement uses browser CSS pixels.
   */
  function previewPan(delta) {
    canvas.classList.add("viewport-panning");

    canvas.style.transform =
      `translate(${delta.x}px, ${delta.y}px)`;
  }

  /**
   * Schedule at most one preview per animation frame.
   */
  function schedulePreview(delta) {
    pendingDelta = delta;

    if (frameId !== null) {
      return;
    }

    frameId = requestAnimationFrame(() => {
      frameId = null;

      const delta = pendingDelta;
      pendingDelta = null;

      if (session && delta) {
        previewPan(delta);
      }
    });
  }

  // === POINTER GESTURE ===

  const gesture = createPointerGesture(canvas, {
    maxPointers: 1,
    movementThreshold: 4,

    canStart: () => canNavigate(),

    onStart: ({ changedPointer }) => {
      const bounds = canvas.getBoundingClientRect();

      if (bounds.width <= 0 || bounds.height <= 0) {
        gesture.cancel("invalid-display");
        return;
      }

      session = {
        shape: getShapeState(),
        file: getArtworkIdentity(),

        display: {
          width: bounds.width,
          height: bounds.height,
        },

        intrinsic: {
          width: canvas.width,
          height: canvas.height,
        },

        start: changedPointer.start,
      };
    },

    onMove: ({ changedPointer }) => {
      if (session) {
        schedulePreview(changedPointer.delta);
      }
    },

    onEnd: ({ activated, changedPointer }) => {
      if (!session || !activated) {
        clearPreview();
        return;
      }

      completePan(changedPointer.delta);
    },

    onCancel: clearPreview,
  });

  /**
   * Cancel an active interaction without committing movement.
   */
  function cancelInteraction(reason = "cancelled") {
    gesture.cancel(reason);
    clearPreview();
  }

  /**
   * Convert the final pointer displacement and commit once.
   */
  function completePan(delta) {
    if (
      !session ||
      !sameShape(session.shape, getShapeState()) ||
      !sameArtwork(session.file, getArtworkIdentity())
    ) {
      clearPreview();
      return;
    }

    cancelScheduledFrame();

    const reference = session.shape;

    const rasterDelta = scaleDisplacement(
      delta,
      session.display,
      session.intrinsic,
    );

    if (rasterDelta.x === 0 && rasterDelta.y === 0) {
      clearPreview();
      return;
    }

    // REQ: Keep the final preview visible while rendering.
    previewPan(delta);

    session = null;
    pendingRender = true;

    canvas.classList.remove("viewport-panning");
    canvas.classList.add("viewport-render-pending");

    committing = true;

    let success;

    try {
      success = dragViewport(rasterDelta);
    } finally {
      committing = false;
    }

    // WHY: At very high magnification, a displacement may
    //      be smaller than representable numerical precision.
    //      Such a no-op will not produce a rendering request.
    if (
      !success ||
      sameShape(reference, getShapeState())
    ) {
      clearPreview();
    }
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
    if (
      session &&
      !sameArtwork(
        session.file,
        getArtworkIdentity(file),
      )
    ) {
      cancelInteraction("artwork-changed");
    }

    if (
      pendingRender &&
      !sameArtwork(
        lastRenderedFile,
        getArtworkIdentity(file),
      )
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
    if (event.key === "Escape" && gesture.isTracking()) {
      event.preventDefault();
      cancelInteraction("escape");
    }
  }

  function handleVisibilityChange() {
    if (document.hidden && gesture.isTracking()) {
      cancelInteraction("document-hidden");
    }
  }

  function handleWindowBlur() {
    if (gesture.isTracking()) {
      cancelInteraction("window-blur");
    }
  }

  function handleResize() {
    if (gesture.isTracking()) {
      cancelInteraction("display-resized");
    }
  }

  function handleScroll() {
    if (gesture.isTracking()) {
      cancelInteraction("display-scrolled");
    }
  }

  document.addEventListener("keydown", handleEscape);

  document.addEventListener(
    "visibilitychange",
    handleVisibilityChange,
  );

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

      document.removeEventListener(
        "keydown",
        handleEscape,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );

      window.removeEventListener(
        "blur",
        handleWindowBlur,
      );

      window.removeEventListener(
        "resize",
        handleResize,
      );

      window.removeEventListener(
        "scroll",
        handleScroll,
        true,
      );

      canvas.classList.remove(
        "viewport-navigation-enabled",
      );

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