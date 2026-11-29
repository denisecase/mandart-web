/* tslint:disable */
/* eslint-disable */

export interface ArtImageShapeInputs {
    image_width: number;
    image_height: number;
    iterations_max: number;
    scale: number;
    x_center: number;
    y_center: number;
    theta: number;
    r_sq_limit: number;
    mand_power_real: number;
    d_f_iter_min: number;
}

export interface ColorPoint {
    position: number;
    color: string;  // Hex color
}

export interface Hue {
    id: string;
    name: string;
    color_points: ColorPoint[];
}

export interface ArtImageColorInputs {
    n_blocks: number;
    n_colors: number;
    spacing_color_far: number;
    spacing_color_near: number;
    y_y_input: number;
    mand_color: Float64Array;
    // Note: colors and hues are accessed via methods
}

export interface ColoredGrid {
    grid: number[][][];  // 3D array: [x][y][rgb]
    width: number;
    height: number;
}

export interface ImageData {
    data: Uint8Array;  // RGBA data
    width: number;
    height: number;
}

export interface CombinedInputs {
    shape_inputs: ArtImageShapeInputs;
    color_inputs: ArtImageColorInputs;
}

export interface PictureDefinition {
    id: string;
    name: string;
    createdDate: string;
    modifiedDate: string;
    imageWidth: number;
    imageHeight: number;
    iterationsMax: number;
    scale: number;
    xCenter: number;
    yCenter: number;
    theta: number;
    rSqLimit: number;
    mandPowerReal: number;
    hues: Array<{
        id: string;
        name: string;
        num: number;
        r: number;
        g: number;
        b: number;
    }>;
    mandColor: {
        r: number;
        g: number;
        b: number;
    };
}



/**
 * Represents color inputs in a WASM-compatible structure
 */
export class JsArtImageColorInputs {
    free(): void;
    [Symbol.dispose](): void;
    constructor(n_blocks: number, n_colors: number, spacing_color_far: number, spacing_color_near: number, y_y_input: number, mand_color_js: Float64Array, colors_js: Array<any>, hues_js: Array<any>);
    n_blocks: number;
    n_colors: number;
    spacing_color_far: number;
    spacing_color_near: number;
    y_y_input: number;
    /**
     * Get mand_color as Float64Array
     */
    mand_color: Float64Array;
}

/**
 * Represents shape inputs in a WASM-compatible structure
 */
export class JsArtImageShapeInputs {
    free(): void;
    [Symbol.dispose](): void;
    constructor(image_width: number, image_height: number, iterations_max: number, scale: number, x_center: number, y_center: number, theta: number, r_sq_limit: number, mand_power_real: number, d_f_iter_min: number);
    d_f_iter_min: number;
    image_height: number;
    image_width: number;
    iterations_max: number;
    mand_power_real: number;
    r_sq_limit: number;
    scale: number;
    theta: number;
    x_center: number;
    y_center: number;
}

/**
 * **WASM API: Clear the grid cache**
 *
 * This function allows clients to explicitly clear the grid cache,
 * which might be useful for low-memory situations.
 *
 * # Returns
 * * The number of cache entries that were cleared
 */
export function api_clear_grid_cache(): number;

/**
 * **WASM API: Compute a Mandelbrot grid from shape inputs**
 *
 * Takes shape inputs from JavaScript and returns a 2D grid of iteration values.
 *
 * # Arguments
 * * `js_inputs` - Shape inputs in JavaScript format
 *
 * # Returns
 * * A 2D array of iteration values as a JsValue
 */
export function api_get_grid_from_shape_inputs(js_inputs: any): any;

/**
 * **WASM API: Generate an image directly from shape and color inputs**
 *
 * This function optimizes performance by caching uncolored grids and
 * reusing them when possible.
 *
 * # Arguments
 * * `js_shape_inputs` - Shape inputs in JavaScript format
 * * `js_color_inputs` - Color inputs in JavaScript format
 *
 * # Returns
 * * An image data structure as a JsValue
 */
export function api_get_image_from_inputs(js_shape_inputs: any, js_color_inputs: any): any;

export function api_get_inputs_from_picdef_string(picdef_json: string): any;

/**
 * Returns version information about the MandArt library
 */
export function api_get_version(): string;

/**
 * Exposes `load_or_compute_default_grid()` to JavaScript.
 */
export function api_load_or_compute_default_grid(): Float64Array;

export function init(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_get_jsartimagecolorinputs_n_blocks: (a: number) => number;
    readonly __wbg_get_jsartimagecolorinputs_n_colors: (a: number) => number;
    readonly __wbg_get_jsartimagecolorinputs_spacing_color_far: (a: number) => number;
    readonly __wbg_get_jsartimagecolorinputs_spacing_color_near: (a: number) => number;
    readonly __wbg_get_jsartimagecolorinputs_y_y_input: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_d_f_iter_min: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_image_height: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_image_width: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_iterations_max: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_mand_power_real: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_r_sq_limit: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_scale: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_theta: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_x_center: (a: number) => number;
    readonly __wbg_get_jsartimageshapeinputs_y_center: (a: number) => number;
    readonly __wbg_jsartimagecolorinputs_free: (a: number, b: number) => void;
    readonly __wbg_jsartimageshapeinputs_free: (a: number, b: number) => void;
    readonly __wbg_set_jsartimagecolorinputs_n_blocks: (a: number, b: number) => void;
    readonly __wbg_set_jsartimagecolorinputs_n_colors: (a: number, b: number) => void;
    readonly __wbg_set_jsartimagecolorinputs_spacing_color_far: (a: number, b: number) => void;
    readonly __wbg_set_jsartimagecolorinputs_spacing_color_near: (a: number, b: number) => void;
    readonly __wbg_set_jsartimagecolorinputs_y_y_input: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_d_f_iter_min: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_image_height: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_image_width: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_iterations_max: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_mand_power_real: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_r_sq_limit: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_scale: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_theta: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_x_center: (a: number, b: number) => void;
    readonly __wbg_set_jsartimageshapeinputs_y_center: (a: number, b: number) => void;
    readonly api_clear_grid_cache: () => number;
    readonly api_get_grid_from_shape_inputs: (a: any) => [number, number, number];
    readonly api_get_image_from_inputs: (a: any, b: any) => [number, number, number];
    readonly api_get_inputs_from_picdef_string: (a: number, b: number) => any;
    readonly api_get_version: () => [number, number];
    readonly api_load_or_compute_default_grid: () => [number, number, number];
    readonly init: () => void;
    readonly jsartimagecolorinputs_mand_color: (a: number) => any;
    readonly jsartimagecolorinputs_new: (a: number, b: number, c: number, d: number, e: number, f: any, g: any, h: any) => [number, number, number];
    readonly jsartimagecolorinputs_set_mand_color: (a: number, b: any) => void;
    readonly jsartimageshapeinputs_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => number;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
