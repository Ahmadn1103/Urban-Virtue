/* Urban Virtue: links to a blend.
   A blend can be written into the studio's address, so it can be shared, bookmarked or opened
   from elsewhere on the site:  /custom-studio?notes=lavender,taifi-rose,sandalwood&parts=1,2,2
   Pure, and tolerant: anything in a link that doesn't make sense is dropped. */

import { INSCRIPTION_MAX, MAX, SIZES, cleanParts, findSize } from "./catalog";

export type BlendLink = { notes: string[]; parts: number[]; size: string; name: string };

const DEFAULT_SIZE = SIZES[0].id;

// `known` says whether a fragrance is one that can be blended today
export function parseBlendQuery(search: string, known: (id: string) => boolean): BlendLink {
  const q = new URLSearchParams(search);

  const notes: string[] = [];
  for (const id of (q.get("notes") ?? "").split(",")) {
    if (notes.length >= MAX) break;
    if (known(id) && !notes.includes(id)) notes.push(id);
  }

  const size = q.get("size") ?? "";
  return {
    notes,
    parts: cleanParts((q.get("parts") ?? "").split(",").map(Number), notes.length),
    size: findSize(size) ? size : DEFAULT_SIZE,
    name: (q.get("name") ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, INSCRIPTION_MAX),
  };
}

// The query string for a blend, leaving out whatever is already the default
export function blendQuery(blend: BlendLink): string {
  const q = new URLSearchParams();
  q.set("notes", blend.notes.join(","));
  if (blend.parts.some((p) => p !== 1)) q.set("parts", blend.parts.join(","));
  if (blend.size !== DEFAULT_SIZE) q.set("size", blend.size);
  if (blend.name) q.set("name", blend.name);
  return q.toString();
}
