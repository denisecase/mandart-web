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

See [Color Palette Reordering](./DRAG_DROP.md).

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

See [Technical Architecture](./ARCH.md).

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
- [x] Employ JavaScript utility tests.
- [x] Verify state management and event handling.
- [x] Verify picture definition loading and saving.
- [x] Verify palette manipulation.
- [x] Update and verify bundled WASM engine.
- [x] Verify browser-to-WASM interoperability.
- [x] Establish automated browser regression tests.

### Phase 3. Coloring Experience

- [x] Employ artwork-first interface.
- [x] Simplify the palette editor.
- [x] Enable adding and removing colors.
- [x] Enable accessible palette reordering.
- [x] Verify responsive recoloring.
- [x] Add palette presets.
- [x] Add undo and redo.
- [x] Add individual palette color locks.
- [x] Enable duplicating individual palette colors.
- [x] Enable live palette adjustments.
- [x] Enable resetting palette adjustments.
- [x] Enable live color spacing adjustments.
- [ ] Verify desktop, tablet, and mobile interaction.

### Phase 4. Gallery Experience

- [x] Improve the visual discovery catalog.
- [x] Preserve discovery metadata and attribution.
- [x] Support intuitive browsing and selection.
- [x] Support importing picture definitions.
- [x] Connect gallery selection to the coloring experience.
- [x] Enable discovery searching and filtering.
- [x] Enable random discovery selection.
- [x] Handle unavailable thumbnails gracefully.
- [x] Preserve current artwork when discovery loading fails.

### Phase 5. Mathematical Exploration

- [x] Introduce optional geometry controls.
- [x] Enable center, magnification, and rotation adjustments.
- [x] Enable multiple Mandelbrot powers.
- [x] Introduce background computation with Web Workers.
- [x] Enable saving new mathematical discoveries.
- [x] Preserve precise mathematical parameter entry.
- [x] Enable incremental mathematical adjustments.
- [x] Enable directional viewport navigation.
- [x] Embed mathematical discovery map.
- [x] Preserve geometry when returning to coloring.

### Phase 6. Collection and Portability

- [x] Manage persistent local artwork storage.
- [x] Enable multiple colorings of the same site.
- [x] Enable saving personal artwork collections.
- [x] Verify portable picture definition loading and saving.
- [x] Enable PNG export.
- [ ] Verify PNG export through automated browser tests.
- [x] Enable reopening and continuing saved work.
- [x] Preserve original discovery provenance.
- [x] Preserve palette editing metadata.
- [ ] Verify complete collection backup and restoration.

### Phase 7. Progressive Web Application

- [ ] Manage application manifest and installation behavior.
- [ ] Enable service worker caching.
- [ ] Enable offline application startup.
- [ ] Enable offline coloring.
- [ ] Enable offline access to saved artwork.
- [ ] Verify application updates and cache invalidation.
- [ ] Verify installation on supported platforms.
- [ ] Verify offline behavior on supported platforms.

### Phase 8. Direct Manipulation and Spatial Interaction

- [x] Establish reusable pointer gesture infrastructure.
- [x] Establish reusable coordinate transformation utilities.
- [x] Establish reusable collection reordering utilities.
- [x] Establish reusable viewport transformation utilities.
- [x] Enable pointer-based palette reordering.
- [x] Enable keyboard-based palette reordering.
- [x] Enable non-drag palette movement controls.
- [x] Preserve palette lock associations during reordering.
- [x] Integrate palette reordering with artistic history.
- [x] Enable direct canvas panning.
- [x] Enable pointer-centered wheel magnification.
- [x] Enable two-finger pinch magnification.
- [x] Enable transitions between panning and pinch magnification.
- [x] Preserve mathematical interaction anchors.
- [x] Separate transient previews from committed application state.
- [x] Commit completed gestures as single logical operations.
- [x] Preserve visual previews during background computation.
- [x] Support interaction cancellation.
- [x] Verify direct manipulation through automated browser tests.
- [ ] Verify physical tablet and mobile touch interactions.

### Phase 9. Collections

| Stage | Capability                                                     | Status   |
| ----- | -------------------------------------------------------------- | -------- |
| 9A    | Versioned collection model and IndexedDB storage foundation    | Complete |
| 9B    | Save current artwork with consistent rendered thumbnails       | Complete |
| 9C    | Browse, open, rename, and delete saved creations               | Complete |
| 9D    | Update existing creations and save independent interpretations | Complete |
| 9E    | Individual artwork export, collection backup and import        | Complete |
| 9F    | Storage persistence, capacity estimates, and quota management  | Planned  |
| 9G    | Separate, bounded mathematical iteration grid caching          | Planned  |

#### Collection Storage and Portability Decisions

| Decision                          | Selected approach                             |
| --------------------------------- | --------------------------------------------- |
| Storage technology                | IndexedDB                                     |
| Storage architecture              | Local-first                                   |
| Collection identity               | Stable UUID                                   |
| Picture representation            | Portable MandArt picture definition           |
| Record schema                     | Versioned                                     |
| Thumbnail format                  | Binary PNG                                    |
| Thumbnail maximum dimension       | 256 pixels                                    |
| Palette locks                     | Independent editing metadata                  |
| Discovery provenance              | Preserved across artistic interpretations     |
| Creation updates                  | Explicit user operation                       |
| Concurrent updates                | Optimistic revision checking                  |
| Save as New                       | Independent collection and picture identities |
| Deletion                          | Individual record with explicit confirmation  |
| Backup format                     | Versioned JSON                                |
| Backup extension                  | `.mandart-collection.json`                    |
| Maximum backup size               | 100 MiB                                       |
| Maximum individual thumbnail size | 1 MiB                                         |
| Import conflicts                  | Skip existing identities                      |
| Import commitment                 | Single transaction                            |
| Signed zero preservation          | Explicit numerical metadata                   |
| Compression                       | None                                          |
| Additional dependencies           | None                                          |
| Backend infrastructure            | None                                          |
| Accounts required                 | None                                          |
| Cross-device transfer             | Portable collection backups                   |
| Mathematical grid cache           | Separate from personal collection storage     |

#### Collection Implementation

- [x] Establish versioned collection record model.
- [x] Establish reusable IndexedDB infrastructure.
- [x] Verify transaction completion guarantees.
- [x] Verify persistence across application reloads.
- [x] Preserve independent artwork snapshots.
- [x] Preserve stable collection identities.
- [x] Preserve mathematical precision.
- [x] Preserve palette locks.
- [x] Preserve discovery provenance.
- [x] Generate proportional artwork thumbnails.
- [x] Verify thumbnail and picture consistency.
- [x] Display persistent personal artwork gallery.
- [x] Enable opening saved creations.
- [x] Restore mathematical and artistic inputs.
- [x] Establish independent artistic history when opening artwork.
- [x] Enable atomic creation renaming.
- [x] Enable individual creation deletion.
- [x] Enable explicit updates to existing creations.
- [x] Enable saving independent new interpretations.
- [x] Prevent stale updates from overwriting newer revisions.
- [x] Prevent updates from recreating deleted records.
- [ ] Verify individual portable MandArt export.
- [ ] Verify individual complete creation backups.
- [ ] Verify complete collection backup export.
- [ ] Verify complete collection backup import.
- [ ] Verify non-destructive collection merging.
- [ ] Verify atomic collection restoration.
- [ ] Verify backup preservation of signed zero.
- [ ] Verify binary thumbnail restoration.
- [ ] Verify repeated imports remain idempotent.
- [ ] Verify invalid backups leave existing collections unchanged.
- [ ] Request persistent browser storage.
- [ ] Report storage usage and estimated available capacity.
- [ ] Handle storage quota limitations.
- [ ] Provide backup guidance.
- [ ] Establish separate mathematical iteration grid storage.
- [ ] Establish exact mathematical grid cache keys.
- [ ] Implement bounded grid cache retention.
- [ ] Verify grid cache eviction preserves personal collections.
- [ ] Verify grid cache reuse across application sessions.

### Verification Milestones

| Milestone                              | Unit tests | Browser tests | Status |
| -------------------------------------- | ---------: | ------------: | ------ |
| Palette duplication and canvas panning |        925 |            43 | Passed |
| Wheel and pinch magnification          |        925 |            50 | Passed |
| 9A. Collection storage                 |        953 |            60 | Passed |
| 9B. Save current artwork               |        962 |            69 | Passed |
| 9C. Collection management              |        964 |            79 | Passed |
| 9D. Update and Save as New             |        964 |            90 | Passed |
| 9E. Collection export and import       |        986 |           102 | Passed |

## Definition of Success

MandArt succeeds when a person can
discover an interesting mathematical image, color it,
save their art, and share it with others.

The experience should be enjoyable for artists, mathematicians,
students, and curious explorers.
