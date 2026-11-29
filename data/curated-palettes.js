// ============================================================
// data/curated-palettes.js
// ============================================================
//
// WHAT: Curated MandArt artistic palette definitions.
//
// WHY: Provide intentional color relationships for artistic
//      experimentation beyond random RGB combinations.
//
// REQ: Preserve palette color ordering.
// REQ: Use hexadecimal RGB color definitions.
// REQ: Keep palette data independent of computational logic.
//
// CUSTOM: Add new curated palettes here.
// CUSTOM: Each palette requires a unique stable identifier,
//         a human-readable name, and an ordered color array.
// ============================================================

export const CURATED_PALETTES = [
    {
        id: "jewel-tones",
        name: "Jewel tones",
        colors: [
            "#240046", "#7B2CBF", "#007F86",
            "#D4AF37", "#E63967",
        ],
    },
    {
        id: "northern-lights",
        name: "Northern lights",
        colors: [
            "#10183F", "#5145A8", "#00B894",
            "#93F9B9", "#D0FF63",
        ],
    },
    {
        id: "autumn",
        name: "Autumn",
        colors: [
            "#632B30", "#B94A24", "#E88C24",
            "#F4C95D", "#687D36",
        ],
    },
    {
        id: "superior-shores",
        name: "Superior shores",
        colors: [
            "#162D50", "#326B8C", "#78B7BC",
            "#C9DAD8", "#E5D4B5",
        ],
    },
    {
        id: "boreal-forest",
        name: "Boreal forest",
        colors: [
            "#182E25", "#315C38", "#78984A",
            "#BCCF8C", "#D9B36C",
        ],
    },
    {
        id: "winter-frost",
        name: "Winter frost",
        colors: [
            "#25364F", "#547A9B", "#91BBD4",
            "#D5E8F0", "#FFFFFF",
        ],
    },
    {
        id: "ocean",
        name: "Ocean",
        colors: [
            "#031D44", "#005F73", "#0A9396",
            "#94D2BD", "#E9D8A6",
        ],
    },
    {
        id: "fire",
        name: "Fire",
        colors: [
            "#360A12", "#9D0208", "#E85D04",
            "#FFBA08", "#FFF3B0",
        ],
    },
    {
        id: "desert-sunset",
        name: "Desert sunset",
        colors: [
            "#573454", "#BA6376", "#E99675",
            "#F6BD83", "#F9DEB7",
        ],
    },
    {
        id: "wildflowers",
        name: "Wildflowers",
        colors: [
            "#554A91", "#BC65AC", "#EF8F98",
            "#F5CE68", "#578C52",
        ],
    },
    {
        id: "pastels",
        name: "Pastels",
        colors: [
            "#F3B8CB", "#FFD5AE", "#FFF1B5",
            "#BCE6C7", "#B7C9F2",
        ],
    },
    {
        id: "peacock",
        name: "Peacock",
        colors: [
            "#172554", "#234E9B", "#008B8B",
            "#79B23C", "#CBA344",
        ],
    },
    {
        id: "copper-and-teal",
        name: "Copper and teal",
        colors: [
            "#12383A", "#287D7D", "#83B9AF",
            "#B87333", "#F1C49B",
        ],
    },
    {
        id: "midnight-gold",
        name: "Midnight gold",
        colors: [
            "#080D1A", "#202B49", "#92702B",
            "#D4AF37", "#FFE9A3",
        ],
    },
    {
        id: "electric",
        name: "Electric",
        colors: [
            "#4814A0", "#FB22A8", "#FFDD00",
            "#52FF00", "#00BFFF",
        ],
    },
    {
        id: "monochrome",
        name: "Monochrome",
        colors: [
            "#111111", "#444444", "#888888",
            "#BBBBBB", "#FFFFFF",
        ],
    },
];

// REQ: Protect shared palette definitions from accidental
//      modification during artistic experimentation.

for (const palette of CURATED_PALETTES) {
    Object.freeze(palette.colors);
    Object.freeze(palette);
}

Object.freeze(CURATED_PALETTES);
