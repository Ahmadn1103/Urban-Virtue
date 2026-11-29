// Urban Virtue: the surface of the oil in the opening, as two CSS clip-path polygons.
//
// Each polygon is the outline of a sheet a fifth wider than the screen (it drifts sideways as
// it rises) whose top edge is the surface: a slope with a long swell and a shorter one riding on
// it. Heights are written as
// multiples of --intro-surf (the depth of the band the surface moves in), so the same outline
// serves a phone and a desktop. This rewrites the two clip-path rules in app/intro.css, between
// their "waves:" comments.
//
//   node tools/opening/waves.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CSS = fileURLToPath(new URL("../../app/intro.css", import.meta.url));
const POINTS = 32;

// rest: where the surface starts, as a share of the band (0 is the top of the band)
// slope: how far it falls from one end of the sheet to the other
// swell: [waves across the sheet, height as a share of the band, phase]
const SHEETS = {
  front: { rest: 0.3, slope: 0.3, swell: [[1.4, 0.15, 0.6], [3.1, 0.05, 2.1]] },
  back: { rest: 0.14, slope: 0.3, swell: [[1.15, 0.12, 3.5], [3.4, 0.05, 0.4]] },
};

function outline({ rest, slope, swell }) {
  const top = [];
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS;
    let y = rest + slope * x;
    for (const [n, h, phase] of swell) y += h * Math.sin(x * n * Math.PI * 2 + phase);
    y = Math.min(1, Math.max(0, y));
    top.push(`${+(x * 100).toFixed(2)}% calc(var(--intro-surf) * ${+y.toFixed(3)})`);
  }
  return `polygon(${top.join(", ")}, 100% 100%, 0 100%)`;
}

let css = readFileSync(CSS, "utf8");
for (const [name, sheet] of Object.entries(SHEETS)) {
  const rule = new RegExp(`(/\\* waves:${name} \\*/\\n)[^\\n]*(\\n\\s*/\\* waves:end \\*/)`);
  if (!rule.test(css)) throw new Error(`No "waves:${name}" rule in app/intro.css`);
  css = css.replace(rule, (_, open, close) => `${open}  clip-path: ${outline(sheet)};${close}`);
}
writeFileSync(CSS, css);
console.log("Wrote the surfaces to app/intro.css");
