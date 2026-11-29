// ============================================================
// render/render-artwork-status.js
// ============================================================
//
// WHAT: Display artwork computation status.
//
// WHY: Provide immediate visual and accessible feedback
//      during asynchronous image generation.
//
// REQ: Do not obscure or clear the current artwork.
// REQ: Do not modify mathematical or artistic state.
// REQ: Support screen-reader announcements.
// REQ: Remain safe in non-browser test environments.
// ============================================================

/**
 * Update the artwork rendering status.
 *
 * @param {boolean} busy - Whether artwork is being computed.
 * @param {string} message - Optional status message.
 */
export function renderArtworkStatus(
    busy,
    message = busy ? "Creating artwork…" : "",
) {
    if (typeof document === "undefined") {
        return;
    }

    const status = document.getElementById("artworkStatus");
    const progress = document.getElementById("artworkProgress");
    const canvasContainer = document.getElementById("canvasContainer");

    if (status && status.textContent !== message) {
        status.textContent = message;
    }

    if (progress) {
        progress.hidden = !busy;
    }

    if (canvasContainer) {
        canvasContainer.setAttribute("aria-busy", String(busy));
    }
}
