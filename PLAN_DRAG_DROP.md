# Color Palette Reordering

## Purpose

Enable intuitive experimentation with color palettes without
changing the underlying fractal geometry.

Palette ordering is a creative input, not merely a presentation detail.

## Interaction Requirements

- Reorder colors using mouse, touch, or keyboard.
- Provide visible feedback during reordering.
- Support moving colors to and from every position.
- Support alternative controls for accessible reordering.
- Allow cancellation without changing the palette.
- Preserve color values during reordering.
- Maintain consistent hue numbering.
- Keep the palette editor and rendered artwork synchronized.

## Computational Requirements

- Update color inputs without modifying shape inputs.
- Reuse the cached fractional iteration grid.
- Avoid unnecessary geometry calculations.
- Avoid unnecessary rendering during intermediate drag events.
- Recolor the artwork when a palette change is committed.
- Preserve the reordered palette when saving a picture definition.

## Architecture Requirements

- Maintain a single authoritative palette state.
- Route palette changes through the established state management system.
- Separate input interaction, state updates, and rendering.
- Avoid unnecessary global functions and event listeners.
- Support desktop, tablet, and mobile interaction.

## Accessibility

- Provide keyboard-accessible reordering controls.
- Maintain meaningful focus during reordering.
- Announce completed reorder operations to assistive technologies.
- Do not require drag and drop to perform any essential operation.

## Verification

- Move the first color to the last position.
- Move the last color to the first position.
- Move colors between adjacent and nonadjacent positions.
- Cancel a reorder operation.
- Handle single-color palettes.
- Preserve all color values and palette length.
- Verify consistent hue numbering.
- Verify mouse, touch, and keyboard interaction.
- Verify saved picture definitions retain palette ordering.
- Verify recoloring does not recalculate fractal geometry.

## Historical Regression Cases

Previous implementations encountered problems with:

- Dragging from the first position.
- Dropping into the first position.
- Drop marker placement.
- Visual feedback.
- Unnecessary full geometry calculations.

Retain these cases in future regression testing.
