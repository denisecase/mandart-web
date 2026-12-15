# Changelog

<!-- markdownlint-disable MD024 -->

All notable changes to this project will be documented in this file.

The format is based on **[Keep a Changelog](https://keepachangelog.com/en/1.1.0/)**
and this project adheres to **[Semantic Versioning](https://semver.org/spec/v2.0.0.html)**.

---

## [Unreleased]

---

## [0.3.0] - 2026-12-15

### Added

- Regression tests for supported MandArt interior color representations.
- Browser tests for array-based and hue-shaped interior colors.
- Automated application, engine, and cache version consistency checks.
- Application and computational engine versions in the footer.
- Security policy, privacy documentation, and license navigation.
- Dependabot monitoring for npm dependencies.
- Incremental mathematical exploration controls for maximum tries,
  rotation, color smoothing limit, exponent, and fractional
  iteration minimum.
- Mouse, touch, and keyboard support for mathematical increments.
- Browser regression test for incremental rotation and restoration.
- Independent coordinate transformation and mathematical viewport
  navigation utilities supporting directional movement, panning,
  anchored zoom, and combined pan-and-zoom gestures.
- Regression tests preserving historical MandArt coordinate and
  rotation conventions across different image dimensions,
  magnification levels, and orientations.
- Centralized palette reordering actions preserving color values,
  associated locks, mathematical geometry, and artistic history.
- Centralized mathematical viewport actions supporting directional
  movement, panning, anchored zoom, and combined pan and zoom.
- Regression tests for atomic navigation, palette identity,
  Undo and Redo, and state preservation.
- Directional mathematical viewport navigation in Explore,
  with fine, medium, and coarse movement increments.
- Magnification-aware and rotation-aware navigation preserving
  artistic inputs and unrelated mathematical parameters.
- Browser regression tests for directional navigation,
  movement increments, and keyboard accessibility.
- Direct manipulation of palette entries using mouse, touch,
  and stylus input.
- Animated palette reorder previews with adjacent row movement.
- Keyboard palette reordering with accessible position announcements.
- Directional palette movement buttons as a non-drag alternative.
- Browser regression tests for palette reordering, cancellation,
  lock preservation, and artistic Undo.
- Palette color duplication with exact RGB preservation and
  immediate insertion below the selected color.
- Independent editing and reordering of duplicated colors.
- Regression tests for duplication, lock preservation,
  independent editing, and artistic Undo and Redo.
- Direct canvas panning in Explore using shared pointer gesture
  infrastructure for mouse, touch, and stylus interaction.
- Immediate visual translation previews during mathematical
  viewport navigation.
- Browser regression tests for canvas panning, cancellation,
  coordinate conversion, and workspace isolation.
- Pointer-centered wheel and trackpad magnification in Explore.
- Two-finger pinch magnification around a moving touch midpoint.
- Continuous transitions between single-pointer panning and
  multi-pointer pan-and-zoom interactions.
- Browser regression tests for anchored magnification, grouped
  wheel interactions, cancellation, and multi-pointer transitions.
- Versioned personal artwork collection records preserving
  complete portable MandArt picture definitions.
- Reusable IndexedDB infrastructure with transaction completion
  guarantees and database upgrade handling.
- Local-first collection persistence with stable identities,
  independent artwork snapshots, provenance, palette locks,
  and optional binary thumbnails.
- Model and native browser storage regression tests covering
  persistence, identity conflicts, replacement, and deletion.
- Save current mathematical and artistic artwork as independent
  personal collection creations.
- Proportional PNG thumbnail generation without additional
  mathematical computation.
- Collection naming, persistent creation counts, and accessible
  save status feedback.
- Regression tests for collection saving, thumbnail encoding,
  palette metadata preservation, and independent artwork snapshots.
- Personal artwork thumbnail gallery with persistent creation
  names and modification dates.
- Open saved creations with complete mathematical inputs,
  artistic inputs, and palette lock restoration.
- Atomic creation renaming with an accessible native dialog.
- Individual creation deletion with explicit confirmation.
- Regression tests for collection browsing, restoration,
  renaming, deletion, and cancellation.
- Explicit Update Existing and Save as New operations for
  personal collection creations.
- Active collection identity and revision tracking.
- Optimistic concurrency checks to prevent stale artwork
  updates from overwriting newer saved revisions.
- Regression tests for independent saves, successive updates,
  identity preservation, and deleted or stale update target
- Individual portable MandArt artwork export from personal
  collection records.
- Individual creation backups preserving collection metadata,
  identities, palette locks, and binary thumbnails.
- Versioned complete collection backup export and import
  for browser-independent preservation and device transfer.
- Non-destructive transactional collection import with explicit
  imported and skipped record counts.
- Backup serialization preserving mathematical precision
  and signed zero.
- Regression tests for portable artwork, backup validation,
  binary thumbnail restoration, and collection merging.
- Reusable browser storage capacity and persistence services.
- Advisory storage usage, quota, and remaining capacity
  information in the Collection workspace.
- Explicit persistent storage requests and browser decision
  feedback.
- Storage capacity warnings and continued backup guidance.
- Regression tests for supported, unsupported, granted,
  denied, and unavailable storage capabilities.
- Standard Ctrl and Cmd keyboard shortcuts for artistic
  Undo and Redo, preserving native text editing behavior.
- Browser regression tests for artistic history keyboard
  shortcuts and mathematical geometry preservation.
- Save Both exports matching MandArt and full-resolution PNG
  files with identical timestamped filename stems, simplifying
  automatic image association in MandArt-Discoveries.

### Changed

- Clarify color spacing and URL-opening labels.
- Improve accessible names for artwork and interior color controls.
- Organize development plans under docs/.
- Align the service worker cache version with the application version.
- Apply hue, saturation, and brightness adjustments immediately
  during slider movement without requiring an Apply button.
- Preserve a reference palette for reversible artistic adjustments
  without cumulative color degradation.
- Apply color spacing changes immediately without requiring
  an Apply button.
- Support resetting color spacing to its pre-adjustment values.
- Prevent programmatic control synchronization from triggering
  additional artistic edits.
- Recalculate artwork immediately when mathematical increment
  controls are activated.
- Preserve full numerical precision and completed-input validation
  for manually entered mathematical parameters.
- Reuse existing Web Worker request coordination to avoid
  accumulating obsolete geometry calculations.
- Replace native HTML drag-and-drop palette interactions with
  shared Pointer Events gesture infrastructure.
- Commit palette ordering only when the interaction completes.
- Consolidate palette reordering through the centralized action service.
- Group palette copy and delete controls vertically to preserve
  space for color swatches.
- Preserve translated artwork previews until asynchronous
  rendering completes.
- Publish artwork rendering lifecycle notifications to
  synchronize computational results with presentation state.
- Unify canvas panning and magnification through a shared
  transient spatial transformation.
- Group successive wheel events into one mathematical update.
- Preserve visual continuity until replacement artwork is drawn.
- Track the inputs represented by the last successfully rendered
  artwork to ensure collection snapshot consistency.
- Initialize collection storage on demand rather than during
  application startup.
- Preserve original discovery provenance across successive
  personal artistic interpretations.
- Strengthen collection picture validation before restoring
  saved artwork.
- Establish independent artistic history when opening a
  personal collection creation.
- Share artwork snapshot and thumbnail capture across
  collection persistence operations.
- Preserve collection identity, creation timestamps, and
  original discovery provenance when updating artwork.
- Clear the persistent update association when deleting
  the active creation without discarding working artwork.
- Removed the dropdown selector (use the preview Gallery instead).
- Updated some pup-up actions and supporting files.

### Fixed

- Reserved progress indicator space to prevent artwork layout shifts
  when background computation starts or finishes.
- Accepted both supported `mandColor` forms (an array of three numbers, or an
  object with `color.red`, `color.green`, and `color.blue`) when validating
  MandArt files, so catalog artwork no longer fails to open with
  "Invalid MandArt JSON data."
- Preserve artistic history for palette reordering involving
  identical colors with different lock states.

---

## [0.2.0] - 2026-11-30

### Added

- Shared interface design tokens for consistent artistic presentation.
- Responsive studio layout for desktop, tablet, and mobile devices.
- Dedicated studio and gallery stylesheets.
- Links to MandArt Discoveries, documentation, and the native macOS
  application.
- Device safe-area styling for future installed PWA experiences.
- Creative workspace navigation for Gallery, Color,
  Explore, and Collection.
- Dedicated mathematical exploration and collection
  workspace foundations.
- Random artwork discovery through Gallery Surprise me.
- Accessible animated artwork computation indicator.
- Reduced-motion support for artwork loading feedback.
- Preserve the current artwork and palette during background
  image computation.
- Color Surprise me for randomized exterior palettes
  without modifying mathematical geometry.
- Restore original colors from the loaded artwork snapshot.
- Preserve Mand interior color, palette size, ordering,
  and color spacing during randomization.
- Accessible creative palette controls.
- 20 additional tests for palette randomization,
  restoration, geometry preservation, and snapshot integrity.
- Individual exterior palette color locks.
- Preserve locked colors during palette randomization.
- Preserve palette locks during color reordering and deletion.
- Artistic Undo and Redo with bounded session-local history.
- Preserve mathematical geometry during history operations.
- Reset artistic history and locks when loading new artwork.
- Accessible palette lock and history controls.
- 22 additional tests for palette locks and artistic history.
- 16 curated artistic palettes with visual color previews.
- Accessible collapsible curated palette collection.
- Adapt curated palettes to existing artwork palette sizes.
- Preserve locked colors, Mand color, color spacing,
  and mathematical geometry during palette application.
- Integrate curated palettes with artistic Undo and Redo.
- 28 additional tests for curated palette definitions,
  interpolation, application, and history integration.
- Global HSV hue, saturation, and brightness adjustments.
- Preserve locked colors during global artistic transformations.
- Accessible collapsible global color adjustment controls.
- Apply color spacing parameters as one artistic transaction.
- 31 additional tests for HSV conversion, artistic adjustments,
  color spacing, numerical preservation, and history integration.
- Preserve Bruce H. Johnson's original MandArt Map
  as a local application resource.
- Reusable mathematical region definitions covering
  all 1920 mapped regions.
- Mathematical coordinate-to-region transformations.
- Region boundary and center calculations.
- Reversible transformations between mathematical
  coordinates and original map image coordinates.
- Region overlay rectangle calculations.
- Responsive client-to-image coordinate transformations
  for mouse and touch navigation.
- Explicit mathematical map boundary ownership policies.
- 44 additional tests for mathematical regions,
  map coordinates, and responsive transformations.
- Exhaustive round-trip verification of all 1920
  mathematical region centers and image overlays.
- Advanced discovery catalog integration with MandArt Discoveries schema 2.0.0.
- Gallery search by artwork name, artistic form, mathematical region, collection, and contributor.
- Combinable Gallery filters with discovery counts and reset controls.
- Support for browsing unclassified discoveries.
- Contributor attribution and source provenance in Gallery artwork cards.
- Automated tests for catalog metadata, occurrence identity, URL resolution, and filtering.
- Dynamic discovery counts in Gallery classification filters.
- Interactive mathematical discovery map based on Bruce H. Johnson's
  original MandArt map.
- Region highlights and discovery counts that respond to active Gallery filters.
- Synchronized map and Gallery region selection.
- On-demand map loading with pointer, touch, and keyboard-accessible
  region selection.
- Mathematical exploration controls based on the original MandArt
  application.
- Editable picture dimensions, mathematical center, magnification,
  rotation, and calculation parameters.
- Standard and custom magnification controls.
- Interactive map selection of mathematical picture centers.
- Mathematical region and picture aspect ratio readouts.
- Delayed numeric input commitment to avoid unnecessary grid
  recalculations while typing.
- Playwright browser end-to-end testing with Chromium.
- Shared deterministic artwork fixtures and canvas pixel verification utilities.
- 22 browser regression tests covering application startup, artistic coloring,
  undo and redo, Gallery selection and filtering, mathematical exploration,
  workspace navigation, and external service failure recovery.
- Interactive, headed, and HTML report modes for browser test development.
- Conditional browser verification in the pre-release workflow when
  the `e2e/` directory exists.

### Changed

- Establish a neutral grayscale interface with lime-green interactive
  accents.
- Prioritize artwork in document order and responsive workspace layout.
- Expand the existing discovery catalog into a responsive artwork gallery.
- Improve color editor presentation and touch target sizes.
- Move project links and historical attribution outside the color editor.
- Preserve existing default palettes, mathematical geometry, rendering
  behavior, and import and export functionality.
- Defer loading and decoding of offscreen discovery thumbnails.
- Improve accessible names for artistic controls.
- Provide keyboard-accessible discovery gallery dismissal.
- Preserve the shared artwork canvas when switching
  editing workspaces.
- Improve gallery artwork selection accessibility
  using native interactive controls.
- Expose original MandArt color spacing parameters as editable
  artistic controls.
- Preserve fractional color spacing values using numeric inputs.
- Avoid intermediate rendering requests while adjusting spacing.
- Position color spacing alongside global artistic controls.
- Replace legacy color spacing toggle with native accessible
  disclosure controls consistent with other palette sections.
- Load discovery catalog metadata on demand to improve application startup performance.
- Use explicit catalog thumbnail associations rather than inferred image filenames.
- Distinguish discoveries with identical names while preserving original artwork identity.
- Improve Gallery artwork captions, responsive filter controls, and missing-preview presentation.
- Preserve active filters when reopening the Gallery.
- Limit Surprise me to discoveries matching the active filters.
- Keep Gallery filtering independent of artwork selection and the catalog.
- Improve catalog loading, empty-result, and error feedback.
- Update filter counts according to other active search and
  classification filters.
- Highlight the Clear filters action when filters are active.
- Clarify Gallery search scope.
- Improve the invitation to open artwork without an available preview.
- Updated MandArt WASM dependency to version 0.3.0, incorporating
  corrected image orientation and rotation conventions.
- Restricted native Node.js test discovery to `tests/**/*.test.js`
  to separate unit and integration tests from browser specifications.
- Improved browser rendering assertions with individual diagnostic
  results for dimensions, opacity, color, rendering status, and
  artwork changes.

### Fixed

- Use a shared artwork loading pathway for gallery selections.
- Preserve the current selection when rebuilding the discovery catalog.
- Eliminate redundant RGBA image generation during artwork loading.
- Reuse the existing canvas renderer during application initialization.
- Synchronize Hold Fraction display with loaded color inputs.
- Preserve native color picker interaction until color selection
  is committed.
- Eliminate conflicting Mand color picker event listeners that
  reset selected colors before state updates.
- Preserve native color picker DOM elements during artistic
  state updates.
- Restore continuous mouse interaction for exterior palette
  and Mand interior color pickers.
- Synchronize existing palette controls without unnecessary
  DOM reconstruction.
- Avoid redundant rendering requests during Mand color editing.
- Removed an unnecessary background loading cooldown that could
  silently discard valid artwork selections.
- Removed a redundant background file-loading event subscription.
- Ensured the background loading guard is released when processing
  completes, including when an error occurs.

---

## [0.1.0] - 2026-11-28

- Initial web application for interactive fractal art recoloring.
- Native HTML, CSS, and JavaScript ES module architecture.
- Integration with the MandArt Rust computational engine via WebAssembly.
- Picture definition loading from local files, URLs, and an image catalog.
- Interactive color palette and color spacing controls.
- Fractional iteration grid reuse for responsive recoloring.
- MandArt picture definition and PNG image export.
- Local storage support.
- GitHub Pages hosting.
- Application architecture documentation and Mermaid diagrams.
- Node.js development configuration and native test runner support.
- GitHub Actions workflows for pre-release verification, link checking,
  SBOM generation, and release publication.
- README technology and workflow status badges.
- Apache License 2.0 and historical attribution notices.
- Machine-readable software citation metadata using CITATION.cff.
- JavaScript unit and integration tests using the native Node.js test runner.
- Published MandArt WASM engine as an exact-version npm dependency.
- Cross-platform WASM distribution staging script.
- Automated restoration of locked npm dependencies.
- GitHub Actions deployment workflow for the assembled static website.
- Verified exact native Rust and WebAssembly RGBA image agreement
  across all 17 published numerical reference fixtures.
- Passed all 579 JavaScript tests, including 20 published-engine
  integration and numerical agreement tests.

### Changed

- Restore the computational engine from npm rather than
  committing duplicate WebAssembly distribution artifacts.
- Verify the staged computational engine during pre-release CI.

---

## [0.0.1] - 2025-03-01

### Added

- initial draft

---

## Notes on Versioning and Releases

- We use **SemVer**:
  - **MAJOR** - breaking changes
  - **MINOR** - backward-compatible additions
  - **PATCH** - fixes, documentation, tooling
- Versions are driven by git tags.
- Tag `vX.Y.Z` to release.

## Updating After Dependabot Merges in GitHub

Review the changes in each Dependabot pull request.
Verify that all required GitHub Actions checks pass.
Merge the pull requests in GitHub.

Then run:

```shell
git pull --ff-only
npm ci
npx playwright install
npm run stage:wasm
npm test
npm run test:e2e
```

Verify all tests pass.

## Release Procedure

Follow these steps when creating a new release.

### Task 0. Update MandArt WASM engine (as needed)

The MandArt Rust engine is independently developed, verified,
versioned, and released.

- Repository: <https://github.com/denisecase/mandart-engine-rust>
- Releases: <https://github.com/denisecase/mandart-engine-rust/releases>
- npm: <https://www.npmjs.com/package/@denisecase/mandart-wasm>

Run in **PowerShell** from the repository root.

IMPORTANT: Replace **Engine version**:

1. In index.html, in `<p id="appVersion">Web 0.2.0 · Engine 0.4.0</p>`
2. In the commands below:

```powershell
npm view @denisecase/mandart-wasm@0.4.0 --prefer-online
npm install --save-exact @denisecase/mandart-wasm@0.4.0
npm run stage:wasm
npm test
```

### Task 1. Update release metadata

1. Update `CITATION.cff`: version and release date.
2. Update `CHANGELOG.md`: move from unreleased, add entry, update links
3. Update `package.json`: version.
4. Update `service-worker.js`: `CACHE_VERSION` .
5. Update `index.html`: Web version `<p id="appVersion">Web 0.2.0 · Engine 0.4.0</p>`

Then, run commands to:

1. Check available dependency updates.
2. Update development dependencies to current releases.
3. Update transitive dependencies within declared constraints.
4. Synchronize the lockfile.

```powershell
npm outdated

npm install --save-dev --save-exact @playwright/test@latest http-server@latest

npm update

npm install --package-lock-only
```

### Task 2. Validate

```powershell
uvx gha-tools@latest autoupdate --version-strategy=specific --pin=all --write .github/workflows

uvx zizmor@latest .github/ --fix

uvx cffconvert --validate

npm ci
npm run stage:wasm

# Check all tracked JavaScript files.
git ls-files '*.js' | ForEach-Object {
    Write-Host "Checking $_"
    node --check $_
    if ($LASTEXITCODE -ne 0) {
        throw "Syntax check failed: $_"
    }
}

# Check generated WASM JavaScript bindings.
node --check public/pkg/mandart_wasm.js
if ($LASTEXITCODE -ne 0) {
    throw "WASM bindings syntax check failed"
}

# Run all unit, integration, and numerical agreement tests.
npm test
npm run test:e2e

# Or specific e2e tests, e.g.
# npx playwright test e2e/resilience.spec.js e2e/startup.spec.js

# optional
npx playwright show-report

# recommended

npx markdownlint-cli2 --fix
```

### Task 3. Commit, push, tag

```shell
git add .
git commit -m "Prepare X.Y.Z"
git push -u origin main
```

Verify actions run on GitHub. After success:

```shell
git tag vX.Y.Z -m "X.Y.Z"
git push origin vX.Y.Z
```

## Only As Needed (delete a tag)

```shell
git tag -d vX.Y.Z
git push origin :refs/tags/vX.Y.Z
```

## Links

[Unreleased]: https://github.com/denisecase/mandart-web/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/denisecase/mandart-web/releases/tag/v0.3.0
[0.2.0]: https://github.com/denisecase/mandart-web/releases/tag/v0.2.0
[0.1.0]: https://github.com/denisecase/mandart-web/releases/tag/v0.1.0
[0.0.1]: https://github.com/denisecase/mandart-web/releases/tag/v0.0.1

<!-- markdownlint-enable MD024 -->
