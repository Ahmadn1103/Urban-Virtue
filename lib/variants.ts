/* Urban Virtue: the sizes a fragrance is sold in.
   The "Sizes" column of assests/products.csv holds them as  label=price|label=price , for example
   "5 mL Oil Roll-On=19.99|60 mL Extrait de Parfum Spray=79.99". Pure, so the browser can use it. */

export type Variant = {
  id: string; // "5ml-oil-roll-on": stored in the bag, so keep it stable once orders exist
  label: string; // "5 mL Oil Roll-On"
  volume: string; // "5 mL"
  format: "oil" | "spray";
  price: number;
  priceLabel: string; // "$19.99"
};

export function money(dollars: number): string {
  return "$" + dollars.toFixed(2);
}

function idOf(label: string): string {
  return label
    .toLowerCase()
    .replace(/(\d)\s+(ml)\b/g, "$1$2")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseSizes(cell: string): Variant[] {
  return cell.split("|").flatMap((raw) => {
    const entry = raw.trim();
    const at = entry.lastIndexOf("=");
    if (at < 1) return [];
    const label = entry.slice(0, at).trim();
    const price = Number(entry.slice(at + 1).trim());
    if (!label || !Number.isFinite(price) || price <= 0) return [];
    const volume = label.match(/^(\d+(?:\.\d+)?)\s*ml\b/i);
    return [
      {
        id: idOf(label),
        label,
        volume: volume ? volume[1] + " mL" : label,
        format: /spray/i.test(label) ? ("spray" as const) : ("oil" as const),
        price,
        priceLabel: money(price),
      },
    ];
  });
}

export function fromPrice(variants: Variant[]): number | null {
  return variants.length ? Math.min(...variants.map((v) => v.price)) : null;
}
