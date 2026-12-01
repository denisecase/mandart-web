# MandArt Web Architecture Overview

This document provides an overview of the MandArt Web application architecture, focusing on the state management system and component structure.

## Overview

The MandArt Web application follows a **modular, component-based architecture** with a clear **separation of concerns**. This ensures maintainability, scalability, and ease of debugging.

### Constants (constants.js)

- Stores application-wide constants.
- Defines paths for **GitHub Pages** and **local development**.
- Ensures path consistency across different environments.

### Globals (globals.js)

- Centralized **UI element ID management**.
- Provides a single source for **querying elements**.
- Prevents hardcoded DOM queries in multiple files.

### Components (components/)

- Presentational components handle interface initialization,
  structure, and display.
- Keep application state and computational logic separate
  from presentation responsibilities.
- UI updates occur in response to state changes.

### Data (`/data`)

- Contains curated application data, including artistic color palettes.
- Separates reusable artistic resources from application logic.

### Models (models/)

- Define **low-level data structures** used throughout the app.
- Encapsulate key attributes and behaviors of entities.

### Render (render/)

- Contains rendering logic for **specific UI components**.
- Ensures a clear **separation of concerns** between data, state, and rendering.
- Files:
  - `render-canvas.js` - Handles rendering of the main drawing canvas.
  - `render-catalog.js` - Manages rendering of the MandArt catalog.
  - `render-catalog-dropdown.js` - Handles dropdown UI elements for catalog selection.
  - `render-color-editor.js` - Manages the UI for selecting and editing colors.

### Services (services/)

- Houses **core functions** related to fetching, processing, and external interactions.
- Manages **file loading, saving, and fetching** operations.
- Interfaces with external sources such as the **MandArt catalog**.

### State (state/)

- **Manages application state** and interacts with **models**.
- Acts as a **single source of truth** for:
  - Catalog state
  - File state
  - Other app-wide state data.
- Emits events when state changes, ensuring a **reactive UI**.

### Styles (`/styles`)

- Contains shared design tokens and specialized interface styles.
- Supports consistent presentation across desktop, tablet,
  and mobile devices.

### Utils (utils/)

- Contains **helper functions** used across multiple modules.
- Avoids redundant code by providing **reusable utility methods**.

### Wiring (wiring/)

- **Connects UI elements to event handlers**.
- Defines event-based interactions for **buttons, modals, dropdowns, and other components**.
- Separates interaction handling from component presentation.

### Workers (`/workers`)

- Execute computationally intensive artwork rendering outside
  the main browser thread.
- Preserve interface responsiveness during mathematical computation.
- Reuse the shared WebAssembly computational engine.

### WebAssembly Distribution (`/public/pkg`)

- Contains the staged distribution of `@denisecase/mandart-wasm`.
- Provides the published computational engine and JavaScript bindings.
- Is restored from the declared npm dependency using `npm run stage:wasm`.

### Verification (`/tests` and `/e2e`)

- Node.js tests verify isolated modules, state transitions,
  computational integration, and numerical agreement.
- Playwright tests verify application behavior in a browser
  using the actual WebAssembly engine.
- Continuous integration executes both verification layers.

## Key Design Principles

- **Separation of Concerns:** Each module has a well-defined responsibility.
- **Event-Driven Architecture:** The app listens for state changes and updates the UI accordingly.
- **Scalability & Maintainability:** New features can be added without disrupting existing functionality.
- **Decoupled Components:** Separate presentation, interaction,
  state management, and computational responsibilities.

## State Management

The state management system follows a simple pub/sub pattern:

1. **Central State Hub**: `state/state-all.js` coordinates application-wide state updates and subscriptions
2. **Domain-specific State**: Separate modules for shape, color, and file state
3. **Event Bus**: Notifications for state changes to update the UI
4. **Immutable Updates**: All state updates create new objects rather than mutating existing ones

### State Flow

```mermaid
flowchart LR
    A[User Input] --> B[State Update]
    B --> C[Event Bus]
    C --> D[Notification]
    D --> E[Subscribers]
    E --> F[UI Update]
```

### Event Infrastructure

Event delivery is centralized in `utils/event-emitter.js`.

The application-wide event bus in `utils/event-bus.js`
delegates to this implementation while preserving its
existing `subscribe()` and `emit()` interface.

```mermaid
flowchart TD
    A["event-emitter.js<br/>Shared event implementation"]
    B["event-bus.js<br/>Application-wide event bus"]

    A --> B
    B --> C[State]
    B --> D[Wiring]
    B --> E[Rendering]
```

#### Event Delivery Contract

- Event names are independent of inherited object properties.
- Each subscription has an independent identity.
- Invalid listeners are rejected immediately.
- Unsubscription is specific and idempotent.
- Events are delivered synchronously in registration order.
- Subscription changes do not interrupt an active delivery.
- Nested event delivery is supported.
- Unused event entries are removed automatically.

#### Design Requirements

- Maintain a single event delivery implementation.
- Preserve existing public interfaces.
- Avoid duplicated subscription and notification logic.
- Verify event infrastructure independently of browser components.

#### Verification

- `tests/event-emitter.test.js`
- `tests/event-bus.test.js`

## Component Structure

Components are designed to be modular and reusable:

- **Canvas**: Handles rendering the Mandelbrot set
- **ColorEditor**: Manages the color palette editing UI
- **Controls**: Provides UI controls for all parameters
- **ColorEditorRow**: Individual row in the color editor

### Component Interaction

```mermaid
flowchart LR
    A[Canvas] <--> B[State Store]
    B <--> C[ColorEditor]
    B <--> D[WASM Services]
    D <--> E[Controls]
```

## Services

Services handle specific application functionality:

- **WASM Service**: Manages communication with the WebAssembly module
- **File Service**: Handles file loading and saving
- **Render Service**: Manages canvas rendering operations
- **Catalog Service**: Handles catalog item loading

## Data Models

The application uses structured data models:

- **Hue**: Represents a color in the palette
- **ShapeInputs**: Manages Mandelbrot shape parameters
- **ColorInputs**: Manages color and palette parameters

## Adding HTML Controls

1. Define the control in HTML with a stable identifier
   and an accessible label.

   ```html
   <label for="spacingColorFar">Spacing Near Edge:</label>
   <input type="number" id="spacingColorFar" min="0" value="1" step="any" />
   ```

2. Register the element in `globals.js` where appropriate.
3. Connect the control to the appropriate interaction handler
   in `wiring/`.
4. Validate inputs before updating the corresponding state.
5. Use state events to coordinate interface updates and rendering.
6. Verify the behavior with unit and browser regression tests.

Artistic controls MUST NOT invalidate unchanged mathematical geometry.
Mathematical controls MUST invalidate geometry when their values change.

## Technology Architecture

MandArt Web is a client-side mathematical art application powered by the MandArt Rust engine compiled to WebAssembly.

The application prioritizes simplicity, portability, reproducibility, and maintainability. No backend server or user account is required for the intended core experience.

| Responsibility                 | Technology                               |
| ------------------------------ | ---------------------------------------- |
| Interface                      | HTML, CSS, JavaScript ES modules         |
| Mathematical engine            | MandArt Rust engine / WebAssembly        |
| Background computation         | Web Workers                              |
| Display                        | HTML Canvas                              |
| Discovery catalog              | MandArt discovery definitions and images |
| Local artwork and grid storage | IndexedDB                                |
| Installable application        | PWA manifest                             |
| Offline functionality          | Service worker                           |
| Hosting                        | GitHub Pages                             |
| Portable artwork               | `.mandart` format                        |
| Image export                   | PNG                                      |

The table describes the intended architecture. Individual capabilities are implemented and verified incrementally.

### Design Principles

- Reuse the existing mathematical engine.
- Separate site definition from color definition.
- Calculate the mathematical grid only when its inputs change.
- Reuse the calculated grid when recoloring.
- Preserve compatibility with existing `.mandart` definitions.
- Preserve discovery attribution.
- Prefer native browser capabilities over additional frameworks.
- Verify correctness before expanding functionality.
- Support installation and offline use progressively.

## Computational Verification Architecture

MandArt separates mathematical geometry from artistic interpretation.
The native Rust engine and the compiled WebAssembly engine MUST
preserve the same computational and image representation contracts.

### Verification Responsibilities

| Repository            | Responsibility                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `mandart-engine-rust` | Mathematical correctness, geometry cache behavior, native reference results                       |
| `mandart-web`         | Integration with the distributed WASM engine, numerical agreement, canvas rendering               |
| `MandArt-Discoveries` | Catalog integrity, source definition compatibility, attribution, and corpus-wide native rendering |

### Native and WASM Numerical Agreement

Identical mathematical and artistic inputs SHOULD produce identical
RGBA image representations across native Rust and WebAssembly execution.

```mermaid
flowchart TD
    A["Shared Test Fixtures<br/>Shape and Color Inputs"]

    A --> B["Native Rust<br/>Core Engine"]
    A --> C["Compiled WASM<br/>Exported JavaScript API"]

    B --> D["Native RGBA Buffer<br/>Width × Height × 4"]
    C --> E["WASM RGBA Buffer<br/>Width × Height × 4"]

    D --> F["Compare Byte for Byte"]
    E --> F

    F --> G{"Identical?"}

    G -->|Yes| H["Record Successful Verification"]
    G -->|No| I["Measure and Investigate Differences"]

    I --> J["Record Reproducible Results"]
    H --> J
```

#### Verification Requirements

- Preserve image width and height.
- Preserve row-major pixel ordering.
- Preserve RGBA component ordering.
- Compare every RGBA component.
- Count differing pixels.
- Measure maximum absolute component differences.
- Investigate numerical differences before introducing tolerances.
- Exercise the actual distributed WASM package.

#### Representative Test Fixtures

| Fixture                       | Verification Objective                        |
| ----------------------------- | --------------------------------------------- |
| Landscape (31 × 19)           | Detect transposition and dimensional errors   |
| Portrait (19 × 31)            | Detect width and height assumptions           |
| Negative rotation             | Verify rotation conventions                   |
| Positive rotation             | Verify rotation conventions                   |
| Deep zoom                     | Verify floating-point coordinate preservation |
| Single-color palette          | Verify minimum renderable palette             |
| Multicolor palette            | Verify artistic color mapping                 |
| Nondefault escape radius      | Verify mathematical parameter handling        |
| Nondefault Mandelbrot power   | Verify mathematical parameter handling        |
| Existing `.mandart` discovery | Verify compatibility with existing artwork    |

### Geometry Cache Architecture

The mathematical geometry depends exclusively on shape inputs.
Artistic interpretation depends on the calculated geometry and color inputs.

Changing artistic inputs MUST NOT require recalculating unchanged
mathematical geometry when the corresponding grid remains cached.

```mermaid
flowchart TD
    A["Shape Inputs"] --> B["Exact Geometry Cache Key"]
    B --> C{"Matching Grid Cached?"}

    C -->|No| D["Calculate Mathematical Grid"]
    D --> E["Store Calculated Grid"]
    E --> F["Mathematical Grid"]

    C -->|Yes| F

    G["Color Inputs"] --> H["Apply Artistic Interpretation"]
    F --> H

    H --> I["Generate RGBA Image"]
    I --> J["Render Canvas"]
```

#### Geometry Cache Verification

Verification MUST use observable geometry computation counts.
Execution time alone is insufficient evidence of cache reuse.

```mermaid
flowchart TD
    A["Start with Empty Cache<br/>Computations: 0"]
    A --> B["Render Initial Artwork<br/>Computations: 1"]
    B --> C["Change Exterior Palette<br/>Computations: 1"]
    C --> D["Change Interior Color<br/>Computations: 1"]
    D --> E["Change Color Spacing<br/>Computations: 1"]
    E --> F["Change Mathematical Scale<br/>Computations: 2"]
    F --> G["Change Rotation<br/>Computations: 3"]
    G --> H["Render Identical Inputs<br/>Computations: 3"]

    classDef compute fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef reuse fill:#dcfce7,stroke:#16a34a,color:#14532d

    class B,F,G compute
    class C,D,E,H reuse
```

#### Expected Computation Sequence

| Operation                 | Geometry Computations | Expected Behavior  |
| ------------------------- | --------------------: | ------------------ |
| Initialize empty cache    |                     0 | No computation     |
| Render initial artwork    |                     1 | Calculate geometry |
| Change exterior palette   |                     1 | Reuse geometry     |
| Change interior color     |                     1 | Reuse geometry     |
| Change color spacing      |                     1 | Reuse geometry     |
| Change mathematical scale |                     2 | Calculate geometry |
| Change rotation           |                     3 | Calculate geometry |
| Render identical inputs   |                     3 | Reuse geometry     |

#### Mathematical Inputs Requiring Cache Invalidation

Each mathematical input MUST participate in geometry cache identity.

- `image_width`
- `image_height`
- `iterations_max`
- `scale`
- `x_center`
- `y_center`
- `theta`
- `r_sq_limit`
- `mand_power_real`
- `d_f_iter_min`

Cache identity MUST preserve exact floating-point values without
rounding or precision-reducing conversions.

#### Artistic Inputs Permitting Cache Reuse

Changes to these inputs MUST NOT invalidate unchanged mathematical
geometry.

- `n_blocks`
- `spacing_color_far`
- `spacing_color_near`
- `y_y_input`
- `mand_color`
- `hues`

Derived artistic values, including `colors` and `n_colors`,
also MUST NOT participate in mathematical geometry cache identity.

### Verification Principles

- Maintain a single mathematical engine implementation.
- Do not duplicate mathematical algorithms in JavaScript.
- Distinguish rendering requests from geometry computations.
- Distinguish geometry computations from color computations.
- Prefer deterministic fixtures over timing-dependent assertions.
- Prefer test-only instrumentation over production diagnostics.
- Verify the compiled WASM artifact distributed with MandArt Web.
- Preserve compatibility with existing artwork.
- Verify computational correctness before expanding functionality.

These requirements describe the intended computational contracts.
Individual requirements are implemented and verified incrementally.

## Benefits of This Architecture

1. **Maintainability**: Clear separation of concerns makes code easier to maintain
2. **Testability**: Components and services can be tested in isolation
3. **Extensibility**: Easy to add new features or modify existing ones
4. **State Management**: Centralized state with predictable updates
5. **Component Reuse**: UI components can be reused across the application
