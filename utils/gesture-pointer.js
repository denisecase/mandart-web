// ============================================================
// utils/gesture-pointer.js
// ============================================================
//
// WHAT: General-purpose pointer gesture coordination.
// WHY: Share interaction infrastructure across collection
//      movement and spatial viewport navigation.
//
// REQ: Support mouse, touch, and stylus input.
// REQ: Support configurable simultaneous pointer counts.
// REQ: Preserve independent pointer snapshots.
// REQ: Distinguish intentional movement from incidental motion.
// REQ: Capture pointers throughout active interactions.
// REQ: Support completion and cancellation.
// REQ: Release pointer capture and event listeners.
// REQ: Do not access application state.
// REQ: Do not perform application-specific calculations.
// REQ: Do not directly modify visual presentation.
//
// OBS: Coordinates are browser client coordinates in CSS pixels.
// OBS: Consumers own animation and computational scheduling.
// OBS: Consumers own touch-action CSS and gesture semantics.
// ============================================================

/**
 * Create a pointer gesture controller.
 *
 * @param {HTMLElement} element - Pointer interaction surface.
 * @param {Object} options - Gesture configuration and callbacks.
 * @returns {Object} Gesture controller.
 */
export function createPointerGesture(
  element,
  {
    maxPointers = 2,
    movementThreshold = 4,
    canStart = () => true,
    onStart = () => {},
    onMove = () => {},
    onPointersChanged = () => {},
    onEnd = () => {},
    onCancel = () => {},
  } = {},
) {
  if (
    !Number.isInteger(maxPointers) ||
    maxPointers < 1 ||
    !Number.isFinite(movementThreshold) ||
    movementThreshold < 0
  ) {
    throw new RangeError("Invalid pointer gesture configuration.");
  }

  const pointers = new Map();

  let activated = false;
  let disposed = false;

  // === POINTER SNAPSHOTS ===

  /**
   * Create an independent pointer snapshot.
   */
  function copyPointer(pointer) {
    return {
      id: pointer.id,
      type: pointer.type,

      start: { ...pointer.start },
      current: { ...pointer.current },

      delta: {
        x: pointer.current.x - pointer.start.x,
        y: pointer.current.y - pointer.start.y,
      },
    };
  }

  /**
   * Capture the current gesture without exposing mutable state.
   */
  function snapshot(changedPointer = null) {
    return {
      activated,
      pointerCount: pointers.size,

      pointers: Array.from(
        pointers.values(),
        copyPointer,
      ),

      changedPointer: changedPointer
        ? copyPointer(changedPointer)
        : null,
    };
  }

  /**
   * Determine whether a pointer position is usable.
   */
  function hasValidPosition(event) {
    return (
      Number.isFinite(event.clientX) &&
      Number.isFinite(event.clientY)
    );
  }

  /**
   * Update the current pointer position.
   */
  function updatePointer(pointer, event) {
    if (!hasValidPosition(event)) {
      return false;
    }

    pointer.current = {
      x: event.clientX,
      y: event.clientY,
    };

    return true;
  }

  /**
   * Determine whether intentional movement has occurred.
   */
  function updateActivation() {
    if (activated) {
      return;
    }

    activated = Array.from(pointers.values()).some(
      (pointer) =>
        Math.hypot(
          pointer.current.x - pointer.start.x,
          pointer.current.y - pointer.start.y,
        ) >= movementThreshold,
    );
  }

  // === POINTER CAPTURE ===

  function releaseCapture(pointerId) {
    if (element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId);
    }
  }

  // === INITIATION ===

  function handlePointerDown(event) {
    if (
      disposed ||
      event.button !== 0 ||
      pointers.has(event.pointerId) ||
      pointers.size >= maxPointers ||
      !hasValidPosition(event) ||
      !canStart(event)
    ) {
      return;
    }

    // WHY: Capture ensures movement and completion remain
    //      observable when the pointer leaves the element.
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // OBS: A pointer may cease to be active before capture.
      return;
    }

    const firstPointer = pointers.size === 0;

    const pointer = {
      id: event.pointerId,
      type: event.pointerType,

      start: {
        x: event.clientX,
        y: event.clientY,
      },

      current: {
        x: event.clientX,
        y: event.clientY,
      },
    };

    pointers.set(pointer.id, pointer);

    if (firstPointer) {
      activated = movementThreshold === 0;

      onStart(snapshot(pointer));
    } else {
      // WHY: Consumers may establish new reference positions
      //      when a second pointer joins an interaction.
      onPointersChanged(snapshot(pointer), "added");
    }
  }

  // === MOVEMENT ===

  function handlePointerMove(event) {
    const pointer = pointers.get(event.pointerId);

    if (!pointer || !updatePointer(pointer, event)) {
      return;
    }

    updateActivation();

    if (!activated) {
      return;
    }

    onMove(snapshot(pointer));
  }

  // === COMPLETION ===

  function handlePointerUp(event) {
    const pointer = pointers.get(event.pointerId);

    if (!pointer) {
      return;
    }

    // REQ: Include the final pointer position even if no
    //      corresponding pointermove event was received.
    updatePointer(pointer, event);
    updateActivation();

    const completed = snapshot(pointer);

    // WHY: Remove the pointer before releasing capture.
    //      Normal capture loss must not cancel the gesture.
    pointers.delete(pointer.id);
    releaseCapture(pointer.id);

    if (pointers.size > 0) {
      onPointersChanged(
        snapshot(pointer),
        "removed",
      );

      return;
    }

    activated = false;

    // OBS: An unactivated gesture represents a click or tap.
    //      Consumers decide whether it requires an action.
    onEnd(completed);
  }

  // === CANCELLATION ===

  /**
   * Cancel the entire active gesture.
   *
   * @param {string} reason - Cancellation reason.
   * @returns {boolean} Whether a gesture was cancelled.
   */
  function cancel(reason = "cancelled") {
    if (pointers.size === 0) {
      return false;
    }

    const cancelled = snapshot();
    const pointerIds = [...pointers.keys()];

    // REQ: Clear state before releasing capture or notifying
    //      consumers to prevent reentrant cancellation.
    pointers.clear();
    activated = false;

    for (const pointerId of pointerIds) {
      releaseCapture(pointerId);
    }

    onCancel(cancelled, reason);

    return true;
  }

  function handlePointerCancel(event) {
    if (pointers.has(event.pointerId)) {
      cancel("pointercancel");
    }
  }

  function handleLostPointerCapture(event) {
    if (pointers.has(event.pointerId)) {
      cancel("lostpointercapture");
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && pointers.size > 0) {
      event.preventDefault();
      cancel("escape");
    }
  }

  // === LIFECYCLE ===

  const listeners = [
    ["pointerdown", handlePointerDown],
    ["pointermove", handlePointerMove],
    ["pointerup", handlePointerUp],
    ["pointercancel", handlePointerCancel],
    ["lostpointercapture", handleLostPointerCapture],
    ["keydown", handleKeyDown],
  ];

  for (const [type, listener] of listeners) {
    element.addEventListener(type, listener);
  }

  /**
   * Dispose of the controller and release its resources.
   */
  function dispose() {
    if (disposed) {
      return;
    }

    disposed = true;

    for (const [type, listener] of listeners) {
      element.removeEventListener(type, listener);
    }

    cancel("disposed");
  }

  return {
    cancel,
    dispose,

    getSnapshot: () => snapshot(),

    isTracking: () => pointers.size > 0,
    isActivated: () => activated,
  };
}