# mandart-web

[![Live App](https://img.shields.io/badge/Live%20App-MandArt-blue)](https://denisecase.github.io/mandart-web/)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS](https://img.shields.io/badge/CSS-663399?logo=css&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-WASM-654FF0?logo=webassembly&logoColor=white)](https://webassembly.org/)
[![Rust Engine](https://img.shields.io/badge/Engine-Rust-000000?logo=rust&logoColor=white)](https://github.com/denisecase/mandart-engine-rust)
[![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)

[![Pre-release Web](https://github.com/denisecase/mandart-web/actions/workflows/pre-release-web.yml/badge.svg)](https://github.com/denisecase/mandart-web/actions/workflows/pre-release-web.yml)
[![Links](https://github.com/denisecase/mandart-web/actions/workflows/links.yml/badge.svg)](https://github.com/denisecase/mandart-web/actions/workflows/links.yml)
[![SBOM](https://github.com/denisecase/mandart-web/actions/workflows/sbom.yml/badge.svg)](https://github.com/denisecase/mandart-web/actions/workflows/sbom.yml)
[![GitHub Release](https://img.shields.io/github/v/release/denisecase/mandart-web)](https://github.com/denisecase/mandart-web/releases/latest)

An interactive web application for exploring and recoloring fractal art.

**Launch MandArt:** <https://denisecase.github.io/mandart-web/>

## Purpose

Finding interesting locations in the Mandelbrot set can be time-consuming.
MandArt separates the discovery of fractal geometry from the creative process of coloring it.

The application calculates a grid of fractional iterations using a Rust computational engine compiled to WebAssembly.
The same grid can be reused with different color palettes, enabling responsive recoloring without recalculating the geometry.

## Features

- Open existing `.mandart` picture definitions from a local file, URL, catalog, or dropdown list.
- Explore different color palettes while preserving fractal geometry.
- Adjust color spacing and interior colors.
- Save recolored picture definitions as `.mandart` files.
- Export artwork as PNG images.

## Examples

![Bright MandArt](examples/bright.jpg)
![Navy MandArt](examples/navy.jpg)

## Run Locally

From the repository root, in VS Code,
right click `index.html` and select "Open with Live Server".
Or start a local HTTP server.

Windows:

```powershell
py -m http.server 8000
```

macOS or Linux:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>.
Press Ctrl+C to stop the server.

## Development

```bash
npm ci
npm run stage:wasm
npm test
```

The application uses native JavaScript ES modules
and the Node.js test runner.
No bundler or external JavaScript framework is required.

## Architecture

```mermaid
flowchart LR
    A["Picture Definition (.mandart)"] --> B[Shape Inputs]
    A --> C[Color Inputs]
    B --> D["Rust/WASM Engine"]
    D --> E[Fractional Iteration Grid]
    E --> F[Color Mapping]
    C --> F
    F --> G[Canvas]
    G --> H[PNG Export]
    C --> I["Picture Definition Export"]
    B --> I
```

The computational engine is maintained separately in
[mandart-engine-rust](https://github.com/denisecase/mandart-engine-rust).

- [Web Application Architecture](docs/ARCH.md)
- [Vision and Development Roadmap](docs/VISION.md)
- [Drag and Drop Plan](docs/DRAG_DROP.md)
- [Engine Architecture and Grid Representation Contract](https://github.com/denisecase/mandart-engine-rust/blob/main/ARCH.md)

## Related Projects

- [MandArt Rust Engine](https://github.com/denisecase/mandart-engine-rust)
- [MandArt Discoveries](https://github.com/denisecase/MandArt-Discoveries)
- [MandArt Documentation](https://denisecase.github.io/MandArt-Docs/documentation/mandart/)
- [MandArt Documentation Repository](https://github.com/denisecase/MandArt-Docs)
- [MandArt for macOS](https://apps.apple.com/us/app/mandart/id6445924588?mt=12)

## Annotations

[.annotations/annotations.md](https://github.com/denisecase/mandart-web/blob/main/.annotations/annotations.md)

## Application

- [Application](https://denisecase.github.io/mandart-web/)

## Changelog

[CHANGELOG.md](https://github.com/denisecase/mandart-web/blob/main/CHANGELOG.md)

## Citation

[CITATION.cff](https://github.com/denisecase/mandart-web/blob/main/CITATION.cff)

## License

[Apache 2.0](https://github.com/denisecase/mandart-web/blob/main/LICENSE)

## Releases

- [GitHub Releases](https://github.com/denisecase/mandart-web/releases)
- [npm](https://pypi.org)
