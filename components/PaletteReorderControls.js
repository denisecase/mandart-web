// ============================================================
// components/PaletteReorderControls.js
// ============================================================
//
// WHAT: Direct manipulation of the ordered exterior palette.
// WHY: Provide responsive mouse, touch, and keyboard reordering.
//
// REQ: Initiate pointer reordering only from a drag handle.
// REQ: Preserve native color picker interaction.
// REQ: Preview movement without modifying committed state.
// REQ: Move adjacent rows aside during reordering.
// REQ: Commit at most one palette action per interaction.
// REQ: Preserve palette locks and artistic history.
// REQ: Cancel when the underlying palette changes.
// REQ: Support keyboard and non-drag pointer alternatives.
// REQ: Preserve focus after keyboard reordering.
// REQ: Respect reduced-motion preferences.
// REQ: Do not directly request canvas rendering.
// ============================================================

import {
  createPointerGesture,
} from "../utils/gesture-pointer.js";

import {
  reorderPalette,
} from "../services/actions-palette.js";

import {
  getColorState,
  subscribeToColorState,
} from "../state/state-color-inputs.js";

import { eventBus } from "../utils/event-bus.js";

// WHY: Initialize only one controller per palette container.
const controllers = new WeakMap();

/**
 * Initialize palette reordering.
 *
 * @param {HTMLElement} list - Palette row container.
 * @returns {Object} Palette reorder controller.
 */
export function initPaletteReorderControls(list) {
  if (controllers.has(list)) {
    return controllers.get(list);
  }

  let session = null;
  let frameId = null;
  let pendingPoint = null;
  let gesture = null;

  const status = document.getElementById(
    "paletteReorderStatus",
  );

  // === PRESENTATION HELPERS ===

  function getRows() {
    return Array.from(
      list.querySelectorAll(".hue-row"),
    );
  }

  function announce(message) {
    if (status) {
      status.textContent = message;
    }
  }

  function focusHandle(index) {
    getRows()[index]
      ?.querySelector(".drag-handle")
      ?.focus({ preventScroll: true });
  }

  /**
   * Capture the original layout without changing the DOM order.
   */
  function begin(row, mode, point = null) {
    if (session) {
      return false;
    }

    const rows = getRows();
    const fromIndex = rows.indexOf(row);

    if (fromIndex < 0 || rows.length < 2) {
      return false;
    }

    const bounds = rows.map(
      (item) => item.getBoundingClientRect(),
    );

    session = {
      mode,
      rows,
      bounds,
      fromIndex,
      toIndex: fromIndex,
      startPoint: point,
      listTop: list.getBoundingClientRect().top,
      scrollTop: list.scrollTop,
      lifted: false,
    };

    return true;
  }

  /**
   * Establish the active visual interaction.
   */
  function lift() {
    if (!session || session.lifted) {
      return;
    }

    session.lifted = true;

    list.classList.add("palette-reordering");

    const row = session.rows[session.fromIndex];

    row.classList.add("palette-reorder-lifted");

    row.querySelector(".drag-handle")
      ?.setAttribute("aria-pressed", "true");

    announce(
      `Color ${session.fromIndex + 1} picked up. ` +
      `Position ${session.toIndex + 1} of ${session.rows.length}.`,
    );
  }

  /**
   * Calculate the change in the list's displayed position.
   *
   * WHY: Preserve pointer alignment during ordinary scrolling.
   */
  function getLayoutShift() {
    if (!session) {
      return 0;
    }

    return (
      list.getBoundingClientRect().top -
      session.listTop -
      (list.scrollTop - session.scrollTop)
    );
  }

  /**
   * Preview a destination using CSS transformations only.
   */
  function preview(toIndex, liftedOffset) {
    if (!session) {
      return;
    }

    const {
      rows,
      bounds,
      fromIndex,
    } = session;

    if (session.toIndex !== toIndex) {
      session.toIndex = toIndex;

      announce(
        `Position ${toIndex + 1} of ${rows.length}.`,
      );
    }

    rows.forEach((row, index) => {
      let offset = 0;

      if (index === fromIndex) {
        offset = liftedOffset;
      } else if (
        fromIndex < toIndex &&
        index > fromIndex &&
        index <= toIndex
      ) {
        offset =
          bounds[index - 1].top -
          bounds[index].top;
      } else if (
        fromIndex > toIndex &&
        index >= toIndex &&
        index < fromIndex
      ) {
        offset =
          bounds[index + 1].top -
          bounds[index].top;
      }

      row.style.transform =
        `translateY(${offset}px)`;
    });
  }

  /**
   * Calculate a pointer-driven insertion destination.
   */
  function previewPointer(point) {
    if (!session) {
      return;
    }

    lift();

    const {
      bounds,
      fromIndex,
      startPoint,
    } = session;

    const offset =
      point.y -
      startPoint.y -
      getLayoutShift();

    const original = bounds[fromIndex];

    const center =
      original.top +
      original.height / 2 +
      offset;

    // Count the unaffected row centers crossed by the
    // lifted row. This produces a final collection index.
    const toIndex = bounds.reduce(
      (count, bound, index) => {
        if (index === fromIndex) {
          return count;
        }

        return count + Number(
          center > bound.top + bound.height / 2,
        );
      },
      0,
    );

    preview(toIndex, offset);
  }

  /**
   * Schedule at most one visual update per animation frame.
   */
  function schedulePreview(point) {
    pendingPoint = point;

    if (frameId !== null) {
      return;
    }

    frameId = requestAnimationFrame(() => {
      frameId = null;

      const point = pendingPoint;
      pendingPoint = null;

      if (session && point) {
        previewPointer(point);
      }
    });
  }

  /**
   * Remove all temporary interaction presentation.
   */
  function clearPresentation() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    pendingPoint = null;

    if (session) {
      for (const row of session.rows) {
        row.style.removeProperty("transform");

        row.classList.remove(
          "palette-reorder-lifted",
        );

        row.querySelector(".drag-handle")
          ?.setAttribute("aria-pressed", "false");
      }
    }

    list.classList.remove("palette-reordering");

    session = null;
  }

  // === COMPLETION AND CANCELLATION ===

  function complete() {
    if (!session) {
      return;
    }

    const {
      fromIndex,
      toIndex,
      mode,
    } = session;

    // WHY: Clear transient state before state subscribers run.
    clearPresentation();

    const success =
      fromIndex === toIndex ||
      reorderPalette(fromIndex, toIndex);

    if (success) {
      announce(
        `Color moved to position ${toIndex + 1}.`,
      );
    } else {
      announce("Color could not be moved.");
    }

    if (mode === "keyboard") {
      focusHandle(success ? toIndex : fromIndex);
    }
  }

  function cancelSession() {
    if (!session) {
      return;
    }

    const { fromIndex, mode } = session;

    clearPresentation();

    announce("Palette reordering cancelled.");

    if (mode === "keyboard") {
      focusHandle(fromIndex);
    }
  }

  function cancelInteraction() {
    if (gesture?.isTracking()) {
      gesture.cancel("palette-changed");
    }

    cancelSession();
  }

  // === POINTER INTERACTION ===

  let startingRow = null;

  gesture = createPointerGesture(list, {
    maxPointers: 1,
    movementThreshold: 4,

    canStart: (event) => {
      const handle = event.target.closest?.(
        ".drag-handle",
      );

      if (
        session ||
        !handle ||
        !list.contains(handle)
      ) {
        return false;
      }

      startingRow = handle.closest(".hue-row");

      return (
        startingRow !== null &&
        getRows().length > 1
      );
    },

    onStart: ({ changedPointer }) => {
      begin(
        startingRow,
        "pointer",
        changedPointer.start,
      );

      startingRow = null;
    },

    onMove: ({ changedPointer }) => {
      if (session?.mode === "pointer") {
        schedulePreview(changedPointer.current);
      }
    },

    onEnd: ({ activated, changedPointer }) => {
      if (session?.mode !== "pointer") {
        return;
      }

      if (!activated) {
        clearPresentation();
        return;
      }

      // REQ: Include the final pointer position even if
      //      the scheduled animation frame has not run.
      previewPointer(changedPointer.current);

      complete();
    },

    onCancel: cancelSession,
  });

  // === KEYBOARD INTERACTION ===

  function handleKeyDown(event) {
    const handle = event.target.closest?.(
      ".drag-handle",
    );

    if (!handle || !list.contains(handle)) {
      return;
    }

    const row = handle.closest(".hue-row");

    if (event.key === "Escape" && session) {
      event.preventDefault();

      cancelInteraction();

      return;
    }

    if (
      event.key === " " ||
      event.key === "Enter"
    ) {
      event.preventDefault();

      if (event.repeat) {
        return;
      }

      if (session?.mode === "keyboard") {
        complete();
      } else if (!session && begin(row, "keyboard")) {
        lift();
      }

      return;
    }

    if (
      session?.mode !== "keyboard" ||
      !["ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      return;
    }

    event.preventDefault();

    const direction =
      event.key === "ArrowUp" ? -1 : 1;

    const toIndex = Math.max(
      0,
      Math.min(
        session.rows.length - 1,
        session.toIndex + direction,
      ),
    );

    const offset =
      session.bounds[toIndex].top -
      session.bounds[session.fromIndex].top;

    preview(toIndex, offset);
  }

  // === NON-DRAG POINTER ALTERNATIVE ===

  /**
   * Move a color directly using an accessible action button.
   */
  function handleClick(event) {
    const button = event.target.closest?.(
      "[data-palette-move]",
    );

    if (
      !button ||
      !list.contains(button) ||
      session
    ) {
      return;
    }

    const rows = getRows();
    const row = button.closest(".hue-row");
    const fromIndex = rows.indexOf(row);

    const direction =
      Number(button.dataset.paletteMove);

    const toIndex = fromIndex + direction;

    if (
      fromIndex < 0 ||
      ![-1, 1].includes(direction) ||
      toIndex < 0 ||
      toIndex >= rows.length
    ) {
      return;
    }

    if (reorderPalette(fromIndex, toIndex)) {
      announce(
        `Color moved to position ${toIndex + 1}.`,
      );

      focusHandle(toIndex);
    }
  }

  // === LIFECYCLE ===

  function handleFocusOut(event) {
    if (
      session?.mode === "keyboard" &&
      !list.contains(event.relatedTarget)
    ) {
      cancelSession();
    }
  }

  function handleEscape(event) {
    if (event.key === "Escape" && session) {
      event.preventDefault();
      cancelInteraction();
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      cancelInteraction();
    }
  }

  list.addEventListener("keydown", handleKeyDown);
  list.addEventListener("click", handleClick);
  list.addEventListener("focusout", handleFocusOut);

  document.addEventListener("keydown", handleEscape);

  document.addEventListener(
    "visibilitychange",
    handleVisibilityChange,
  );

  window.addEventListener("blur", cancelInteraction);

  // WHY: A gesture must not reorder entries belonging to
  //      a palette that has changed since initiation.
  const unsubscribeColor =
    subscribeToColorState(cancelInteraction);

  const unsubscribeLocks = eventBus.subscribe(
    "palette-locks-changed",
    cancelInteraction,
  );

  const controller = {
    cancel: cancelInteraction,

    dispose() {
      gesture.dispose();

      cancelSession();

      unsubscribeColor();
      unsubscribeLocks();

      list.removeEventListener(
        "keydown",
        handleKeyDown,
      );

      list.removeEventListener(
        "click",
        handleClick,
      );

      list.removeEventListener(
        "focusout",
        handleFocusOut,
      );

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
        cancelInteraction,
      );

      controllers.delete(list);
    },
  };

  controllers.set(list, controller);

  return controller;
}