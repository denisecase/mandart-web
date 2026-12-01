# Modern Drag-and-Drop Interaction Design

## Purpose

Drag and drop provides a direct manipulation interface for moving, ordering,
placing, and exchanging objects.
A well-designed implementation communicates
what is being moved, where it can be placed, and
what will happen when the interaction completes.

The objective is predictable, responsive, accessible interaction across mouse,
touch, stylus, and keyboard input without compromising application correctness
or computational performance.

This reference applies to ordered collections, palettes, spatial arrangements,
boards, puzzles, and other interactive applications
and is independent of any particular application, framework,
rendering technology, or deployment model.

## Design Principles

- Prefer direct manipulation over separate selection and confirmation steps
  for ordinary, reversible operations.
- Provide immediate visual feedback throughout the interaction.
- Separate transient interaction state from committed application state.
- Preserve object identity and associated metadata during movement.
- Validate the proposed operation before committing it.
- Commit a completed interaction as one logical operation.
- Support cancellation without modifying the underlying application state.
- Provide equivalent keyboard and non-drag interaction alternatives.
- Preserve normal scrolling and other unrelated interactions.
- Avoid unnecessary computation, persistence, network requests, and rendering.
- Prefer native platform capabilities when they satisfy the interaction contract.

## Interaction Model

A drag interaction consists of initiation, movement, destination evaluation,
and completion.
The visual presentation represents a prospective operation
until the operation is committed.

| Phase    | Responsibility                                                       |
| -------- | -------------------------------------------------------------------- |
| Idle     | Present available objects and their interaction affordances.         |
| Initiate | Identify the source object and capture relevant interaction context. |
| Lift     | Indicate that an object is being manipulated.                        |
| Move     | Track the pointer or keyboard-selected destination.                  |
| Preview  | Communicate the prospective placement and its validity.              |
| Commit   | Validate and apply the requested operation atomically.               |
| Cancel   | Restore the original presentation without committing changes.        |
| Settle   | Reconcile the presentation with committed application state.         |

```mermaid
flowchart TD
    A[Idle] --> B[Initiate interaction]
    B --> C[Capture source and context]
    C --> D[Preview movement]
    D --> E[Evaluate destination]
    E --> D
    E --> F{Interaction ends}
    F -->|Valid completion| G[Commit operation]
    F -->|Cancellation or invalid destination| H[Discard preview]
    G --> I[Reconcile presentation]
    H --> I
    I --> A
```

### Initiation

The source object MUST be identifiable before movement begins.
A dedicated handle is useful when an object contains
other interactive controls or when normal movement should
remain available for scrolling, selection, or editing.

A movement threshold can distinguish an intended drag from an ordinary click
or tap.
The threshold SHOULD be appropriate to input device and interface.
An arbitrary long-press delay is not required when a dedicated handle already
communicates the intended action.

### Movement and Preview

The manipulated object SHOULD appear connected to the user's movement.
The interface SHOULD communicate prospective destination before release.

For ordered collections, neighboring objects can move aside to reveal an
insertion position.
For spatial arrangements, a preview can indicate alignment,
snapping, occupancy, or collision constraints.
For exchanges, both affected positions can be highlighted.

Preview feedback MUST NOT imply that an invalid operation is permitted.
A user SHOULD be able to distinguish a valid destination, an invalid destination,
and the unchanged source position.

### Completion and Cancellation

A completed interaction MUST be validated against the current application
state before commitment.
A release outside a valid destination SHOULD cancel
unless another behavior is explicitly defined by the application.

Cancellation MUST remove temporary visual feedback and leave committed state
unchanged.
Cancellation conditions include explicit cancellation, interrupted
pointer input, loss of capture, removal of the source object, and invalidation
of the interaction context.

A completed operation that produces no meaningful change SHOULD NOT create a
history entry or trigger downstream computation.

## Operation Semantics

Drag and drop is an input mechanism rather than an application operation.
The domain determines the meaning of the proposed movement.

| Operation | Meaning                                                                |
| --------- | ---------------------------------------------------------------------- |
| Reorder   | Change an object's position within an ordered collection.              |
| Move      | Transfer an object to another position or collection.                  |
| Swap      | Exchange two objects or occupied positions.                            |
| Place     | Assign an object to a spatial location or available slot.              |
| Copy      | Create a distinct object at a destination while preserving the source. |

The intended operation MUST be explicit in the interaction design.
An occupied destination, for example, may imply insertion,
exchange, replacement, or rejection depending on the domain.
These behaviors SHOULD NOT be inferred implicitly from the input mechanism.

### Identity and Metadata

Position is not necessarily object identity.
Reordering an object MUST preserve its associated attributes,
permissions, locks, annotations, and other metadata
unless the operation explicitly changes those properties.

Stable identifiers SHOULD be preferred over collection indices when objects can
be added, removed, or reordered during an interaction.
Indices can represent positions but SHOULD NOT substitute for durable identity.

A lock or constraint MUST have defined semantics.
A property lock may prevent editing an object's attributes while allowing movement.
A position lock may instead prohibit moving the object.
The interface and validation logic MUST apply the same interpretation.

## Spatial Interaction and Viewport Navigation

Direct manipulation encompasses several related interaction patterns.
These patterns share interaction infrastructure but differ in their
coordinate systems, constraints, and state-transition semantics.

| Interaction | Operation                     | Example                       |
| ----------- | ----------------------------- | ----------------------------- |
| Reorder     | Change relative position      | Rearrange palette colors      |
| Swap        | Exchange object positions     | Exchange two objects          |
| Translate   | Change spatial position       | Move an object                |
| Pan         | Change viewport center        | Navigate mathematical artwork |
| Zoom        | Change viewport magnification | Examine finer details         |
| Rotate      | Change orientation            | Rotate an object or viewport  |

### Shared Interaction Architecture

```mermaid
flowchart TD
    A[Interaction Infrastructure] --> B[Discrete Movement]
    A --> C[Continuous Movement]

    B --> D[Reorder]
    B --> E[Swap]

    C --> F[Translate]
    C --> G[Pan]
    C --> H[Zoom]
    C --> I[Rotate]

    D --> J[Validated State Transaction]
    E --> J
    F --> J
    G --> J
    H --> J
    I --> J

    J --> K[State Notification]
    K --> L[Presentation Update]
```

The interaction infrastructure SHOULD remain independent of
application-specific movement semantics.

### Viewport Navigation

A viewport represents a visible portion of an underlying spatial
or mathematical domain.

Viewport navigation SHOULD support:

- Direct pointer-based panning.
- Directional navigation controls.
- Incremental zoom controls.
- Mouse-wheel zoom where appropriate.
- Touch-based pinch-to-zoom.
- Keyboard navigation.
- Explicit numerical positioning where precision is required.
- Cancellation of incomplete interactions.
- Restoration of a previously established viewport.

Panning and zooming SHOULD operate consistently across input
devices.

### Directional Navigation

Directional controls provide an accessible alternative to dragging
and allow predictable incremental movement.

```mermaid
flowchart TD
    U[Up] --> C[Viewport Center]
    L[Left] --> C
    R[Right] --> C
    D[Down] --> C

    C --> S[Spatial Coordinate Transformation]
    S --> V[Updated Viewport]
```

Movement increments SHOULD be proportional to the visible spatial
extent rather than fixed absolute domain coordinates.

This ensures that navigation remains useful at different
magnification levels.

Fine, medium, and coarse movement increments MAY be provided.

### Coordinate Systems

Spatial interactions MUST distinguish between:

- Browser viewport coordinates.
- Displayed element coordinates.
- Intrinsic image coordinates.
- Application or mathematical coordinates.

Coordinate transformations MUST account for applicable:

- Display scaling.
- Device pixel density.
- Magnification.
- Rotation.
- Axis orientation.
- Coordinate origin.
- Aspect ratio.

Application coordinates SHOULD retain their full available
numerical precision.

### Pan Interaction

During panning, the presentation SHOULD follow the pointer
without waiting for expensive computational operations.

```mermaid
sequenceDiagram
    actor User
    participant Interaction
    participant Presentation
    participant State
    participant Renderer

    User->>Interaction: Begin pan
    Interaction->>Interaction: Capture initial viewport

    loop Pointer movement
        User->>Interaction: Move pointer
        Interaction->>Presentation: Preview translation
    end

    User->>Interaction: Release pointer
    Interaction->>State: Commit updated center
    State->>Renderer: Request updated rendering
    Renderer->>Presentation: Replace preview
```

Related spatial coordinates MUST be committed atomically.

Cancellation MUST restore the original presentation without
modifying committed viewport state.

### Zoom Interaction

Zooming changes the visible spatial extent or magnification
of the viewport.

Zoom operations SHOULD use multiplicative rather than additive
increments.

Typical interaction mechanisms include:

- Zoom-in and zoom-out buttons.
- Configurable zoom multipliers.
- Mouse-wheel or trackpad interaction.
- Two-pointer pinch gestures.
- Explicit magnification entry.

Zooming SHOULD preserve an appropriate anchor point.

For centered zoom controls, the viewport center remains fixed.

For pointer-centered zoom, the spatial point beneath the pointer
remains stationary relative to the displayed viewport.

For pinch-to-zoom, the gesture midpoint provides a natural
zoom anchor.

### Combined Pan and Zoom

Pan and zoom SHOULD be treated as complementary operations
within a unified viewport navigation model.

```mermaid
flowchart TD
    A[Viewport Navigation] --> B[Pan]
    A --> C[Zoom]
    A --> D[Combined Gesture]

    B --> E[Center]
    C --> F[Magnification]
    D --> E
    D --> F

    E --> G[Atomic Viewport State]
    F --> G

    G --> H[Rendering Request]
    H --> I[Updated Presentation]
```

A combined gesture MAY modify both position and magnification.

Multi-pointer interactions SHOULD calculate transformations
relative to an initial gesture snapshot rather than repeatedly
transforming previously modified values.

This reduces cumulative numerical error and supports predictable
gesture cancellation.

### Computationally Expensive Viewports

Some applications require substantial computation when spatial
parameters change.

Examples include:

- Mathematical visualization.
- Fractal rendering.
- Geographic information systems.
- Scientific simulation.
- Computer-aided design.
- Large image processing.

These applications SHOULD separate immediate visual feedback
from expensive computational updates.

The existing presentation MAY be temporarily translated or
scaled while a gesture is in progress.

Computational requests SHOULD be coordinated to prevent
accumulation of obsolete intermediate requests.

Only the most recent valid rendering result SHOULD replace
the active presentation.

Temporary presentation transformations MUST NOT modify the
underlying application data.

#### Preview Retention and Rendering Handoff

Applications with asynchronous rendering SHOULD preserve visual
continuity between direct manipulation and computational results.

The interaction lifecycle SHOULD proceed as follows:

1. During movement, temporarily translate or scale the existing
   presentation without initiating expensive computation.
2. On successful completion, atomically commit the affected
   spatial parameters.
3. Retain the temporary presentation while the replacement
   content is computed.
4. Remove the temporary transformation when the replacement
   content has been successfully drawn.

The presentation MUST NOT revert to its original position
between gesture completion and replacement rendering.

````mermaid
flowchart TD
    A[Original Presentation] --> B[Interactive Preview]
    B --> C{Interaction Completed}
    C -->|Cancelled| A
    C -->|Accepted| D[Atomic State Commit]
    D --> E[Retain Preview During Computation]
    E --> F{Rendering Result}
    F -->|Accepted| G[Draw Replacement Content]
    G --> H[Remove Temporary Transformation]
    F -->|Failed| I[Clear Preview and Report Failure]
    F -->|Obsolete| J[Discard Obsolete Result]
```

Replacement rendering and removal of the temporary transformation
SHOULD occur within the same presentation frame.

Failed rendering MUST release retained previews and communicate
the failure appropriately.

Obsolete rendering results MUST NOT replace newer content or
clear previews associated with newer interactions.

### Verification

Viewport navigation SHOULD be verified across:

- Mouse, touch, stylus, and keyboard interaction.
- Different display sizes and pixel densities.
- Different magnification levels.
- Rotated coordinate systems.
- Positive and negative coordinate values.
- Combined pan and zoom gestures.
- Gesture cancellation.
- Rapid consecutive navigation operations.
- Computational delays.
- Numerical precision limits.
- Restoration of prior viewport state.

## Architecture

The implementation SHOULD separate input handling, destination calculation,
visual feedback, domain operations, and downstream effects.

| Responsibility         | Role                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------ |
| Input adapter          | Translate pointer, keyboard, or alternative control actions into interaction events. |
| Interaction controller | Manage the lifecycle and transient interaction state.                                |
| Destination evaluator  | Determine the proposed operation and destination from movement and constraints.      |
| Presentation layer     | Render temporary positions, highlights, and movement feedback.                       |
| Domain operation       | Validate and commit the requested state transition.                                  |
| State and history      | Maintain authoritative state and reversible operations.                              |
| Effect coordination    | Request computation, rendering, persistence, or synchronization as necessary.        |

```mermaid
flowchart LR
    A[Input adapter] --> B[Interaction controller]
    B --> C[Destination evaluator]
    C --> B
    B --> D[Transient presentation]
    B -->|Valid completion| E[Domain operation]
    E --> F[Committed state]
    F --> G[History and effects]
    F --> H[Authoritative presentation]
````

Simplified:

```mermaid
flowchart LR
    A[Input] --> B[Gestures]
    B --> C[Actions]
    C --> D[State]
    D --> E[Rendering]
```

### Transient Interaction State

Transient state belongs to the active interaction and SHOULD contain only the
information required to manage it.
Typical information includes:

- Source identity and initial position.
- Pointer identity and initial contact coordinates, when applicable.
- Current pointer position or keyboard-selected destination.
- Proposed operation and destination validity.
- Relevant source and destination bounds.
- Context or revision information needed to detect conflicting changes.

The interaction controller MAY retain a snapshot of relevant state but SHOULD
NOT duplicate the entire application state unnecessarily.

Temporary previews MUST NOT become authoritative domain state simply because
an object appears to move on screen.

### Domain Operations

Domain operations SHOULD be independent of DOM elements, pointer events, and
animation.
They SHOULD be callable from keyboard interactions, explicit move controls,
tests, and other application workflows.

A domain operation SHOULD:

1. Resolve the source and destination against current state.
2. Validate object identity, bounds, permissions, and domain constraints.
3. Detect operations that produce no meaningful change.
4. Prepare the complete resulting state, including associated metadata.
5. Commit the result atomically.
6. Notify interested subscribers once for the logical operation.

A failed operation MUST NOT leave a partially modified collection, board,
or associated metadata.

### History and Downstream Effects

When history is supported, a completed drag SHOULD create one undoable
transaction regardless of the number of intermediate positions visited.
Undo and redo MUST restore the relevant object arrangement and metadata.

Expensive computation SHOULD occur after a successful commit rather than
on every movement event.
A preview that requires computation SHOULD use a
bounded, explicitly designed preview mechanism.

A presentation-only movement MUST NOT cause unnecessary domain updates,
persistence, network activity, or invalidation of unrelated computational caches.

## Browser Implementation

### Pointer Events

For custom direct manipulation within a web application, Pointer Events provide
a unified input model for mouse, touch, and stylus.
Native HTML drag and drop remains appropriate for use cases
such as file transfer and interoperability with external applications.
The two mechanisms have different purposes and
SHOULD NOT compete to handle the same interaction.

A custom pointer interaction typically uses:

| Event or capability       | Responsibility                                                |
| ------------------------- | ------------------------------------------------------------- |
| `pointerdown`             | Identify the source and initialize the interaction.           |
| `setPointerCapture()`     | Continue receiving events when the pointer leaves the handle. |
| `pointermove`             | Update the prospective destination and visual feedback.       |
| `pointerup`               | Validate and commit or cancel the operation.                  |
| `pointercancel`           | Cancel an interrupted interaction.                            |
| `lostpointercapture`      | Clean up an interaction that unexpectedly loses capture.      |
| `releasePointerCapture()` | Release capture when explicitly ending an interaction.        |

Only the initiating pointer SHOULD control an active single-object drag.
Additional contacts SHOULD NOT unexpectedly change the source or destination.
Cleanup SHOULD be safe to execute more than once because several termination
events may occur for the same interaction.

Pointer capture directs subsequent events to the capturing element.
Destination selection MUST therefore use explicit hit testing
or geometric calculations rather than assuming that the
event target identifies the destination.

### Touch and Scrolling

Normal touch scrolling SHOULD remain available outside drag-specific controls.
When a dedicated handle owns a drag gesture, CSS `touch-action: none` can be
applied to that handle rather than the entire list or application.

Auto-scroll SHOULD support destinations beyond the visible viewport.
When the pointer approaches a relevant scroll boundary, the controller can scroll the
container at a bounded rate and recalculate destination geometry as the visible
region changes.
Auto-scroll MUST stop when the interaction ends.

### Destination Calculation

Destination calculation SHOULD be deterministic and independently testable.

For ordered collections, insertion boundaries can be derived from row centers
or other clearly defined geometry.
An insertion boundary and the final object
index are not always the same value: removing the source object can shift
subsequent indices.
The implementation MUST account for this distinction.

For spatial arrangements, destination calculation may involve coordinate
conversion, snapping, occupancy tests, or collision detection.
Viewport, container, and model coordinates MUST be distinguished explicitly.

Scrolling, zooming, resizing, and animated displacement can invalidate cached
bounds.
Geometry SHOULD be refreshed when necessary without creating repeated
layout work during every pointer event.

## Visual Presentation

### Movement Feedback

A lifted object MAY be represented by the original element, a temporary overlay,
or a visual proxy.
The chosen presentation MUST preserve the connection between
source and destination and
MUST NOT expose duplicate interactive controls to assistive technology.

Useful visual feedback includes:

- A visible grip or other manipulation affordance.
- A lifted appearance using elevation, outline, or contrast.
- A placeholder indicating the source or prospective destination.
- Smooth displacement of neighboring objects.
- Valid and invalid destination indicators.
- A clear final placement after completion.

Visual indicators SHOULD remain distinguishable without relying solely on color.
Animation SHOULD clarify movement rather than introduce unnecessary delay.
Reduced-motion preferences MUST be respected.

### Rendering Performance

Pointer movement can produce events more frequently than the display refreshes.
The presentation layer SHOULD retain the latest interaction coordinates and
coordinate visual updates using `requestAnimationFrame()` where appropriate.

CSS transforms are generally suitable for temporary visual displacement.
Repeated DOM reconstruction and alternating layout reads and writes SHOULD be
avoided during movement.
Geometry reads can be grouped separately from visual
writes when practical.

Transient overlays SHOULD NOT participate in ordinary document layout unless
intentional layout changes are part of the design.
The implementation SHOULD avoid unexpected layout shifts and
preserve focus throughout reconciliation.

## Accessibility

Pointer interaction alone is insufficient for an accessible drag-and-drop
interface.
Every supported domain operation SHOULD have an equivalent
non-drag mechanism.

### Keyboard Interaction

A keyboard interaction can follow the same lifecycle as a pointer interaction:

| Key            | Example behavior                              |
| -------------- | --------------------------------------------- |
| Space or Enter | Select or lift the focused object.            |
| Arrow keys     | Move the prospective destination.             |
| Space or Enter | Commit the proposed operation.                |
| Escape         | Cancel and restore the original presentation. |

These bindings are an example interaction convention, not a universal keyboard
standard.
They SHOULD be adapted to the widget's semantics and MUST NOT
interfere with ordinary text editing or unrelated navigation.

Focus SHOULD remain associated with the manipulated object or an appropriate
corresponding control after completion or cancellation.
Keyboard controls MUST provide meaningful accessible names and
visible focus indicators.

### Non-Drag Pointer Alternatives

Provide an alternative that can perform the operation without requiring a
continuous dragging gesture.
Examples include Move Up and Move Down buttons,
a destination selector, and selecting a source followed by tapping a target.

Keyboard support alone does not provide a single-pointer alternative for users
who cannot perform dragging movements.
Accessibility verification SHOULD
consider both mechanisms.

### Announcements and Feedback

Assistive technology users SHOULD receive meaningful announcements about
selection, prospective destination, completion, and cancellation when these
changes are not otherwise communicated by the interface.

Announcements SHOULD be concise and SHOULD NOT repeat for every pixel of
pointer movement.
Use appropriate native semantics and live regions where
needed rather than relying on obsolete drag-specific ARIA attributes.

## Verification Strategy

Verification SHOULD distinguish domain correctness, interaction behavior,
rendering behavior, accessibility, and device compatibility.

### Domain and Unit Tests

| Scenario                          | Expected result                                   |
| --------------------------------- | ------------------------------------------------- |
| Move first object to last         | Correct final ordering.                           |
| Move last object to first         | Correct final ordering.                           |
| Move between adjacent positions   | Correct insertion without index errors.           |
| Move to original position         | No meaningful state change or history entry.      |
| Move object with metadata         | Identity and metadata are preserved.              |
| Move to invalid destination       | Operation is rejected without partial changes.    |
| Exchange occupied positions       | Both positions are updated atomically.            |
| Cancel interaction                | Original state remains unchanged.                 |
| Source removed during interaction | Stale operation is rejected safely.               |
| Undo and redo                     | Arrangement and associated metadata are restored. |

Tests for specific operation types apply only where those operations are
supported by the application.

### Browser and Integration Tests

- Exercise actual mouse dragging through multiple destinations.
- Exercise touch and stylus input where supported by the test environment.
- Exercise keyboard initiation, movement, completion, and cancellation.
- Verify equivalent non-drag pointer controls.
- Verify first, last, adjacent, and offscreen destinations.
- Verify invalid destinations and interrupted pointer capture.
- Verify scrolling outside drag handles and auto-scroll during dragging.
- Verify focus preservation and meaningful accessibility feedback.
- Verify repeated interactions without duplicate event handlers.
- Verify that preview movement does not commit application state.
- Verify one logical state transition per completed operation.
- Verify downstream computation and cache behavior using observable events
  or counters rather than timing alone.
- Verify persistence and reload behavior when the application supports saving.

Automated pointer-event simulation does not establish complete physical-device
compatibility.
Real-device testing SHOULD include representative mouse, touch,
and stylus environments as appropriate to the application.

### Performance Verification

Performance verification SHOULD evaluate both startup behavior and interaction
responsiveness.
Page-load metrics alone do not establish drag quality.

Useful observations include frame consistency, long tasks, input-to-visual
feedback latency, unexpected layout shifts, and the number of domain commits
or computational requests generated during an interaction.

Performance measurements SHOULD use representative object counts, scrollable
collections, device capabilities, and computational workloads.
Results SHOULD be compared against a recorded baseline
rather than inferred from architectural changes alone.

## Implementation Sequence

1. **Define operation semantics.** Establish supported movements, destinations,
   identity rules, metadata handling, and domain constraints.
2. **Implement domain operations.** Verify atomic state transitions, no-op
   behavior, cancellation semantics, and history independently of the interface.
3. **Implement destination evaluation.** Verify coordinate conversions,
   insertion boundaries, snapping, and invalid destination handling.
4. **Implement the interaction controller.** Establish pointer capture,
   movement tracking, completion, cancellation, and cleanup.
5. **Implement visual feedback.** Add lifted presentation, prospective placement,
   neighboring displacement, and auto-scroll where required.
6. **Implement accessible alternatives.** Provide keyboard and non-drag pointer
   mechanisms using the same domain operations.
7. **Integrate application effects.** Connect committed operations to history,
   rendering, computation, persistence, and synchronization as appropriate.
8. **Verify behavior and performance.** Run unit, integration, accessibility,
   and real-device checks before replacing an established interaction.
9. **Remove superseded mechanisms.** Eliminate redundant handlers, obsolete
   styles, and competing implementations after verification.

## Acceptance Criteria

A drag-and-drop implementation is complete when the supported operations are
predictable, reversible where appropriate, accessible through equivalent input
mechanisms, and correctly integrated with authoritative application state.

The interface MUST provide meaningful feedback without committing unintended
changes.
Domain invariants and object metadata MUST be preserved.
Cancellation and invalid operations MUST leave committed state unchanged.
A completed interaction SHOULD produce one logical state transition
and only the downstream effects required by that transition.

The implementation SHOULD remain maintainable without unnecessary framework
coupling, duplicated interaction logic, or dependence on incidental browser
behavior.

## Standards and References

- [Pointer Events](https://www.w3.org/TR/pointerevents/)
- [HTML Drag and Drop](https://html.spec.whatwg.org/multipage/dnd.html)
- [WCAG: Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [CSS Media Queries: Reduced Motion](https://www.w3.org/TR/mediaqueries-5/#prefers-reduced-motion)
- [MDN: requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
