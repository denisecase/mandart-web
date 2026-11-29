// ============================================================
// wiring/wiring-workspaces.js
// ============================================================
//
// WHAT: Connect creative workspace navigation to existing UI.
//
// WHY: Allow users to switch between creative activities
//      without disturbing the current artwork.
//
// REQ: Color is the default editing workspace.
// REQ: Gallery uses the existing catalog event wiring.
// REQ: Preserve mathematical and artistic application state.
// REQ: Preserve the shared canvas and initialized WASM engine.
// REQ: Prevent duplicate navigation listeners.
//
// OBS: Explore and Collection panels are initial UI foundations.
// ============================================================

import { eventBus } from "../state/state-all.js";

const initializedNavigations = new WeakSet();

const WORKSPACES = [
    {
        buttonId: "workspaceColor",
        panelId: "colorEditor",
    },
    {
        buttonId: "workspaceExplore",
        panelId: "exploreEditor",
    },
    {
        buttonId: "workspaceCollection",
        panelId: "collectionEditor",
    },
];

/**
 * Initialize creative workspace navigation.
 *
 * WHY: Workspace changes affect presentation only.
 *      They must not trigger mathematical recalculation.
 */
export function initWorkspaceWiring() {
    const navigation = document.getElementById("workspaceNav");

    if (!navigation || initializedNavigations.has(navigation)) {
        return;
    }

    const workspaces = WORKSPACES.map((workspace) => ({
        button: document.getElementById(workspace.buttonId),
        panel: document.getElementById(workspace.panelId),
    }));

    const galleryButton =
        document.getElementById("workspaceGallery");

    if (
        !galleryButton ||
        workspaces.some(({ button, panel }) => !button || !panel)
    ) {
        console.error("ERROR Workspace navigation elements missing.");
        return;
    }

    /**
     * Activate an editing workspace.
     *
     * @param {string} buttonId Selected workspace button.
     */
    function activateWorkspace(buttonId) {
        for (const { button, panel } of workspaces) {
            const active = button.id === buttonId;

            button.setAttribute(
                "aria-pressed",
                String(active),
            );

            panel.hidden = !active;
        }
    }

    // Connect each editing workspace.

    for (const { button } of workspaces) {
        button.addEventListener("click", () => {
            activateWorkspace(button.id);
        });
    }

    // WHY: Reuse existing discovery catalog event wiring.

    galleryButton.addEventListener("click", () => {
        eventBus.emit("request-catalog");
    });

    // REQ: Begin in the artistic coloring workspace.

    activateWorkspace("workspaceColor");

    initializedNavigations.add(navigation);
}
