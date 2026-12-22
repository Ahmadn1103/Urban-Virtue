// What each flacon design loads, kept apart from the flacons' code so a page can ask the
// browser to fetch these early without carrying three.js to do it (see FlaconAhead).

// The house's 2026 flacon (flacon2026.js): its meshes, built in Blender from the photographs
// (tools/bottle-2026), and its label's print, lifted from the same photographs
export const BOTTLE_2026 = {
  model: "/hero/bottle-2026.glb",
  // its label's print, 2048 wide so it stays sharp up close (AVIF, 120 KB); the 1024-wide
  // WebP stands in where AVIF cannot be read
  label: "/hero/bottle-2026-label-2048.avif",
  labelFallback: "/hero/bottle-2026-label.webp",
  // the light tent its gold reflects (tools/bottle-2026/bake-tent.mjs)
  env: "/hero/tent-env-v2.webp",
};

// What the flacon the site shows (flacon.js) needs, fetched alongside the page that draws it.
// For the first flacon (flacon3d.js) these were its room and the emblem on its label:
//   [{ href: ROOM_SRC, as: "image" }, { href: "/brand/uv-logo-512.jpg", as: "image" }]
export const FLACON_PRELOAD = [
  { href: BOTTLE_2026.model, as: "fetch" },
  { href: BOTTLE_2026.label, as: "image" },
  { href: BOTTLE_2026.env, as: "image" },
];
