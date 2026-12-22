/* Urban Virtue: reading the words people type into Square. Pure. */

const SMALL_WORDS = new Set(["and", "of", "the", "by", "for", "de", "du"]);
const KEEP_UPPER = new Set(["VA", "UV", "AKA"]);

export function titleCase(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const bare = word.replace(/[^A-Za-z]/g, "");
      if (KEEP_UPPER.has(bare)) return word;
      const lower = word.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.replace(/[a-z]/, (ch) => ch.toUpperCase());
    })
    .join(" ");
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isShouting(s: string): boolean {
  const letters = s.replace(/[^A-Za-z]/g, "");
  return letters.length >= 3 && letters === letters.toUpperCase();
}

// Square keeps an item's description as HTML. The ends of paragraphs and lines become `gap`.
export function stripHtml(html: string, gap = " "): string {
  return html
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])>/gi, gap)
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
