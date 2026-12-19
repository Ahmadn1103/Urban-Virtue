/* Urban Virtue: the sizes a fragrance is sold in.
   Each size is one of the item's variations in Square (lib/products.ts reads them). parseSizes also
   reads sizes written as  label=price|label=price , which the tests use. Pure, so the browser can
   use it. */

export type Variant = {
  id: string; // the Square variation's id: stored in the bag, and sent to Square at checkout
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

// One size, from its label ("10 mL Oil Roll-On") and price in dollars. Null when it has no usable price.
export function toVariant(id: string, label: string, price: number): Variant | null {
  label = label.trim();
  if (!label || !Number.isFinite(price) || price <= 0) return null;
  const volume = label.match(/^(\d+(?:\.\d+)?)\s*ml\b/i);
  return {
    id,
    label,
    volume: volume ? volume[1] + " mL" : label,
    format: /spray/i.test(label) ? "spray" : "oil",
    price,
    priceLabel: money(price),
  };
}

export function parseSizes(cell: string): Variant[] {
  return cell.split("|").flatMap((raw) => {
    const entry = raw.trim();
    const at = entry.lastIndexOf("=");
    if (at < 1) return [];
    const label = entry.slice(0, at).trim();
    const v = toVariant(idOf(label), label, Number(entry.slice(at + 1).trim()));
    return v ? [v] : [];
  });
}

export function fromPrice(variants: Variant[]): number | null {
  return variants.length ? Math.min(...variants.map((v) => v.price)) : null;
}
