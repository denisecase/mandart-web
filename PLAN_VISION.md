# MandArt Vision and Development Roadmap

## Vision

MandArt is an art studio that makes the beauty of
fractals accessible through
discovery, coloring, and creative exploration.

The application invites artistic experimentation
with no mathematical or programming expertise required.

## Goals

- Easy to discover beautiful fractal artwork.
- Coloring is intuitive, responsive, and enjoyable.
- Encourages artistic experimentation.
- Supports optional mathematical exploration.
- Preserves and shares mathematical site discoveries.
- Supports desktop, tablet, and mobile devices.
- Supports installation and offline use.
- Provides a durable, portable artwork format.
- Does not require subscriptions, accounts, or backend infrastructure
  for the core creative experience.

## Core Concepts

MandArt separates site discovery from artistic interpretation.

| Concept        | Description                                       |
| -------------- | ------------------------------------------------- |
| Site           | A location and geometry in the mathematical space |
| Iteration grid | Calculated fractional iteration values for a site |
| Palette        | An ordered collection of colors                   |
| Coloring       | The mapping of iteration values to colors         |
| Artwork        | A site combined with a particular coloring        |
| Discovery      | A preserved mathematical site, with attribution   |
| Collection     | Artwork saved by the user                         |

A single mathematical site can support many artistic interpretations.

```mermaid
flowchart TD
    A[Mathematical Site] --> B[Fractional Iteration Grid]
    B --> C[Color Mapping]
    D[Palette and Color Parameters] --> C
    C --> E[Artwork]
    E --> F[Collection]
    E --> G[Share or Export]
```

## User Experience

Application is organized around four complementary user activities:
Gallery, Color, Explore, and Collection.

### Gallery

Discover interesting mathematical sites and existing artwork.

- Browse artwork visually.
- Display thumbnails of existing MandArt discoveries.
- Preserve discovery names and attribution.
- Select artwork to begin coloring.
- Open existing `.mandart` picture definitions.
- Support importing local files and remote picture definitions.

The gallery should provide an inviting starting point without
requiring users to understand fractal parameters.

### Color

Provide the primary creative experience.

- Display artwork prominently.
- Change individual palette colors.
- Add, remove, and reorder colors.
- Adjust color spacing and distribution.
- Adjust interior colors.
- Preview changes responsively.
- Experiment with palette presets.
- Undo and redo artistic changes.
- Save and export artwork.

Keep mathematical geometry unchanged by default.

Calculate the fractional iteration grid once and reuse it
while experimenting with colors.

See [Color Palette Reordering](PLAN_DRAG_DROP.md).

### Explore

Allow users to discover and modify mathematical geometry.

- Adjust center coordinates.
- Adjust magnification.
- Adjust rotation.
- Select Mandelbrot powers.
- Adjust iteration limits.
- Preview new mathematical sites.
- Save interesting discoveries.
- Return to coloring without losing the discovered geometry.

Mathematical site exploration is optional.
Users can create artwork without
entering numerical coordinates or
understanding complex mathematics.

### Collection

Preserve the user's creative work.

- Save favorite artwork.
- Preserve multiple colorings of the same mathematical site.
- Reopen and continue previous work.
- Duplicate artwork for further experimentation.
- Preserve discovery attribution.
- Export portable `.mandart` picture definitions.
- Export PNG images.
- Import previously saved artwork.

Use local browser storage for convenience and portable files
for durable preservation and sharing.

## Experience Flow

```mermaid
flowchart LR
    A[Gallery] --> B[Color]
    B --> C[Collection]
    B <--> D[Explore]
    D --> C
    C --> B
    C --> E[Export and Share]
```

Users may begin with an existing discovery, create a new
mathematical discovery, or reopen their own artwork.

## Interaction Principles

- Artwork is the primary visual focus.
- Controls support rather than dominate the artwork.
- Common creative operations should be easy to discover.
- Advanced mathematical controls should be available when needed.
- Recoloring should feel immediate.
- Longer calculations should provide visible feedback.
- Essential operations must not require precise pointer movement.
- Essential operations must not require drag and drop.
- Support mouse, touch, and keyboard interaction.
- Preserve user work during navigation and experimentation.

## Mathematical Foundations

- Reuse the existing MandArt Rust computational engine.
- Preserve compatibility with existing `.mandart` definitions.
- Keep mathematical shape inputs separate from color inputs.
- Preserve numerical precision in mathematical site definitions.
- Preserve palette ordering and hue numbering.
- Preserve established image orientation.
- Preserve the identity and attribution of mathematical discoveries.
- Never reuse a grid calculated for different shape inputs.

## Performance

Separate computationally expensive geometry calculations from
relatively inexpensive coloring operations.

| User operation                        | Recalculate geometry |
| ------------------------------------- | -------------------- |
| Change palette color                  | No                   |
| Add or remove palette color           | No                   |
| Reorder palette                       | No                   |
| Change color spacing                  | No                   |
| Change interior color                 | No                   |
| Change center coordinates             | Yes                  |
| Change magnification                  | Yes                  |
| Change rotation                       | Yes                  |
| Change Mandelbrot power               | Yes                  |
| Change iteration limit                | Yes                  |
| Change computational image dimensions | Yes                  |

Move expensive computations away from the main UI thread
as needed to maintain responsive interaction.

## Preservation and Portability

The `.mandart` picture definition is the portable
representation of mathematical and artistic intent.

A PNG image preserves the visual result.

Calculated iteration grids are derived data that may be
cached or regenerated.

Browser storage provides convenient access to working artwork
but is not a substitute for durable file export.

Preserve compatibility with existing MandArt discoveries
and artwork whenever possible.

## Technology Strategy

- Use native HTML, CSS, and JavaScript ES modules.
- Use Rust/WebAssembly computational engine.
- Use HTML Canvas for artwork rendering.
- Use Web Workers for background computation as needed.
- Use IndexedDB for persistent local collections and optional grid caching.
- Use a web application manifest for installation.
- Use a service worker for offline functionality.
- Use GitHub Pages for hosting.
- Add dependencies only when needed.

See [Technical Architecture](PLAN_ARCH.md).

## Development Roadmap

### Phase 1. Computational Foundation

- [x] Modernize Rust development environment.
- [x] Establish reproducible dependency management.
- [x] Document grid representation and rotation conventions.
- [x] Verify mathematical grid generation.
- [x] Verify color mapping.
- [x] Verify grid flattening and reconstruction.
- [x] Verify image generation.
- [x] Verify picture definition parsing.
- [x] Verify CSV serialization and deserialization.
- [x] Execute WebAssembly API tests.
- [x] Execute WebAssembly cache tests.
- [x] Correct cache-key precision.
- [x] Centralize picture definition parsing.
- [ ] Complete independent native-versus-WASM numerical comparison.
- [ ] Verify cache reuse using explicit computation counts.

### Phase 2. Web Application Foundation

- [x] Employ modular web architecture.
- [x] Employ JavaScript project configuration.
- [x] Employ GitHub Actions verification workflows.
- [x] Document technology architecture.
- [ ] Employ JavaScript utility tests.
- [ ] Verify state management and event handling.
- [ ] Verify picture definition loading and saving.
- [ ] Verify palette manipulation.
- [ ] Update and verify bundled WASM engine.
- [ ] Verify browser-to-WASM interoperability.

### Phase 3. Coloring Experience

- [ ] Employ artwork-first interface.
- [ ] Simplify the palette editor.
- [ ] Enable adding and removing colors.
- [ ] Enable accessible palette reordering.
- [ ] Verify responsive recoloring.
- [ ] Add palette presets.
- [ ] Add undo and redo.
- [ ] Verify desktop, tablet, and mobile interaction.

### Phase 4. Gallery Experience

- [ ] Improve the visual discovery catalog.
- [ ] Preserve discovery metadata and attribution.
- [ ] Support intuitive browsing and selection.
- [ ] Support importing picture definitions.
- [ ] Connect gallery selection to the coloring experience.

### Phase 5. Mathematical Exploration

- [ ] Introduce optional geometry controls.
- [ ] Enable center, magnification, and rotation adjustments.
- [ ] Enable multiple Mandelbrot powers.
- [ ] Introduce background computation with Web Workers.
- [ ] Enable saving new mathematical discoveries.

### Phase 6. Collection and Portability

- [ ] Manage persistent local artwork storage.
- [ ] Enable multiple colorings of the same site.
- [ ] Enable favorites and saved collections.
- [ ] Verify portable picture definition import and export.
- [ ] Verify PNG export.
- [ ] Enable reopening and continuing saved work.

### Phase 7. Progressive Web Application

- [ ] Manage application manifest and installation behavior.
- [ ] Enable service worker caching.
- [ ] Enable offline application startup.
- [ ] Enable offline coloring.
- [ ] Enable offline access to saved artwork.
- [ ] Verify application updates and cache invalidation.
- [ ] Verify installation on supported platforms.

## Definition of Success

MandArt succeeds when a person can
discover an interesting mathematical image, color it,
save their art, and share it with others.

The experience should be enjoyable for artists, mathematicians,
students, and curious explorers.
