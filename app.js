// app.js - Core application logic and initialization

import {
  DEFAULT_MANDART_FILE_URL,
  DEFAULT_MANDART_FILE_STEM,
} from "./constants.js";
import { initGlobals, getUIElement } from "./globals.js";
import { eventBus, initState } from "./state/state-all.js";
import { initWiring } from "./wiring/wiring-all.js";
import {
  initWasmService as initWasm,
  getWasmModule,
} from "./services/wasm-initializer.js";
import { initRenderCanvas } from "./render/render-canvas.js";
import { initColorEditorControls } from "./components/ColorEditorControls.js";
import { initRenderColorEditor } from "./render/render-color-editor.js";
import { getMandartJsonStringFromUrl } from "./services/get-mandart-json-string-from-url.js";
import { initRenderCatalog } from "./render/render-catalog.js";
import { setCatalogSelection } from "./state/state-catalog-file-select.js";
import { fetchCatalog } from "./services/catalog-fetcher.js";

/**
 * **Initializes the MandArt Web application**
 */
export async function initApp() {
  console.log("APP INIT 1 Initializing MandArt Web application");

  try {
    // Initialize UI element references
    await initGlobals();
    console.log("APP INIT 2 Global UI references initialized");

    // Initialize State Management
    initState();
    console.log("APP INIT 3 State management initialized");

    // Initialize wiring (event listeners)
    initWiring();
    console.log("APP INIT 4 Wiring initialized");

    // Initialize WASM
    await initWasm();
    if (!getWasmModule())
      throw new Error("ERROR Failed to initialize WASM module");
    console.log("APP INIT 5 WASM initialized");

    // REQ: Initial artwork must not wait for Gallery metadata.
    // WHY: Prepare Gallery metadata and initial previews
    //      after the first successful artwork render.

    const unsubscribeCatalogPreload = eventBus.subscribe(
      "artwork-rendered",
      () => {
        unsubscribeCatalogPreload();

        void fetchCatalog()
          .then((catalog) => {
            // REQ: Limit speculative image downloads.
            const previews = catalog
              .filter((item) => item.png_path)
              .slice(0, 12);

            for (const item of previews) {
              const image = new Image();
              image.fetchPriority = "low";
              image.decoding = "async";
              image.src = item.png_path;
            }
          })
          .catch((error) => {
            // REQ: Gallery remains retryable on failure.
            console.warn("Background catalog preload failed:", error);
          });
      },
    );

    // Set the catalog selection to the default file
    setCatalogSelection(DEFAULT_MANDART_FILE_URL);
    console.log(
      `APP INIT 7 Set default catalog selection to ${DEFAULT_MANDART_FILE_STEM}`,
    );

    // Load default MandArt file from the default URL
    const jsonString = await getMandartJsonStringFromUrl(
      DEFAULT_MANDART_FILE_URL,
    );
    console.log("APP INIT 8 Default file loaded", jsonString);

    // Initialize UI Components
    // REQ: Reuse the renderer's existing canvas instance.
    // WHY: Prevent duplicate canvas subscriptions and initialization.
    initRenderCanvas();
    console.log("APP INIT 9 Canvas components initialized");

    initColorEditorControls();
    console.log("APP INIT 10 Color editor controls initialized");

    initRenderColorEditor();
    console.log("APP INIT 11 renderer initialized");

    // Initialize Catalog Rendering
    initRenderCatalog();
    console.log("APP INIT 12 Catalog UI rendering initialized");

    console.log("APP INIT MandArt Web application initialized successfully");
    return true;
  } catch (error) {
    console.error("ERROR APP INIT Error initializing application:", error);
    return false;
  }
}
