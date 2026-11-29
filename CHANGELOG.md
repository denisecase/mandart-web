# Changelog

<!-- markdownlint-disable MD024 -->

All notable changes to this project will be documented in this file.

The format is based on **[Keep a Changelog](https://keepachangelog.com/en/1.1.0/)**
and this project adheres to **[Semantic Versioning](https://semver.org/spec/v2.0.0.html)**.

---

## [Unreleased]

---

## [0.1.0] - 2026-11-28

- Initial web application for interactive fractal art recoloring.
- Native HTML, CSS, and JavaScript ES module architecture.
- Integration with the MandArt Rust computational engine via WebAssembly.
- Picture definition loading from local files, URLs, an image catalog, and a dropdown list.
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

---

## Notes on Versioning and Releases

- We use **SemVer**:
  - **MAJOR** - breaking changes
  - **MINOR** - backward-compatible additions
  - **PATCH** - fixes, documentation, tooling
- Versions are driven by git tags.
- Tag `vX.Y.Z` to release.

## Release Procedure

Follow these steps when creating a new release.

### Task 0. Update MandArt WASM engine (as needed)

The MandArt Rust engine is independently developed, verified,
versioned, and released.

- Repository: <https://github.com/denisecase/mandart-engine-rust>
- Releases: <https://github.com/denisecase/mandart-engine-rust/releases>

#### 0.A Update the engine

From the MandArt Web repository root, run in PowerShell.
Replace the version with the desired engine release version.

```powershell
./update-engine.ps1 -Version 0.2.0
```

#### 0.B Verify compatibility

```powershell
npm test

git status
git diff --stat
```

### Task 1. Update release metadata

1. Update `CHANGELOG.md`: move from unreleased, add entry, update links
2. Update version in `package.json`.

### Task 2. Validate

```shell
npm test

# recommended
uvx gha-tools autoupdate --pin=all --write .github/workflows
uvx zizmor@latest .github/ --fix=all
npx markdownlint-cli2 --fix
```

### Task 3. Commit, push, tag

```shell
git add -A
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
git tag -d vX.Z.Y
git push origin :refs/tags/vX.Z.Y
```

## Links

[Unreleased]: https://github.com/denisecase/mandart-engine-web/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/denisecase/mandart-engine-web/releases/tag/v0.1.0

<!-- markdownlint-enable MD024 -->
