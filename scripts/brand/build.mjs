// Generates Sketchema brand assets. Run: pnpm brand
// Wordmarks are outlined from Geist (SIL OFL 1.1) so they render identically everywhere.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import opentype from "opentype.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const out = (p) => join(root, p);
const fontDir = out("node_modules/geist/dist/fonts/geist-sans");
const semibold = opentype.parse(readFileSync(join(fontDir, "Geist-SemiBold.ttf")).buffer);
const regular = opentype.parse(readFileSync(join(fontDir, "Geist-Regular.ttf")).buffer);

export const COLORS = {
  ink: "#0e1222",
  paper: "#f6f7fb",
  brand: "#5b5bf6",
  brandDark: "#8285ff",
  amber: "#f5a524",
  cardFill: "#f4f5ff",
  cardHeader: "#6e6eff",
  cardRow: "#c9ccE8",
  tileFrom: "#23285c",
  tileTo: "#0d1024",
};

/** Mark artwork on a 64×64 grid, without the tile. */
function markArt({ fill = COLORS.cardFill, header = COLORS.cardHeader, row = COLORS.cardRow, line = COLORS.amber } = {}) {
  return `
  <rect x="7" y="12" width="27" height="19" rx="4" fill="${fill}"/>
  <path d="M7 16a4 4 0 0 1 4-4h19a4 4 0 0 1 4 4v2H7z" fill="${header}"/>
  <rect x="11" y="21.5" width="15" height="2.4" rx="1.2" fill="${row}"/>
  <rect x="11" y="25.8" width="10" height="2.4" rx="1.2" fill="${row}"/>
  <rect x="30" y="34" width="27" height="19" rx="4" fill="${fill}"/>
  <path d="M30 38a4 4 0 0 1 4-4h19a4 4 0 0 1 4 4v2H30z" fill="${header}"/>
  <rect x="34" y="43.5" width="15" height="2.4" rx="1.2" fill="${row}"/>
  <rect x="34" y="47.8" width="10" height="2.4" rx="1.2" fill="${row}"/>
  <g fill="none" stroke="${line}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M34 21.5H39.5Q43.5 21.5 43.5 25.5V28.5"/>
    <path d="M43.5 28.5L38.5 34M43.5 28.5V34M43.5 28.5L48.5 34"/>
  </g>`;
}

/** Full tile mark (64×64 user units), optionally transformed. */
function tile(id, transform = "") {
  return `
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${COLORS.tileFrom}"/><stop offset="1" stop-color="${COLORS.tileTo}"/>
    </linearGradient>
  </defs>
  <g transform="${transform}">
    <rect width="64" height="64" rx="14" fill="url(#${id})"/>
    <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" stroke="#fff" stroke-opacity="0.08"/>
    ${markArt()}
  </g>`;
}

// opentype.js 2.0's toPathData() emits NaN for some coordinates; serialize commands ourselves.
const n = (v) => +v.toFixed(2);
const toD = (cmds) =>
  cmds
    .map((c) =>
      c.type === "M" || c.type === "L"
        ? `${c.type}${n(c.x)} ${n(c.y)}`
        : c.type === "Q"
          ? `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`
          : c.type === "C"
            ? `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`
            : "Z",
    )
    .join("");

/** Lays out text manually with kerning + tracking (em) and returns {d, width}. */
function textPath(font, text, size, x, baseline, trackingEm = 0) {
  const glyphs = [...text].map((ch) => font.charToGlyph(ch)); // no ligatures: opentype.js emits NaN paths for some
  const scale = size / font.unitsPerEm;
  let cursor = x;
  const parts = [];
  glyphs.forEach((g, i) => {
    parts.push(toD(g.getPath(cursor, baseline, size).commands));
    let adv = g.advanceWidth * scale + trackingEm * size;
    if (i < glyphs.length - 1) adv += (font.getKerningValue(g, glyphs[i + 1]) || 0) * scale;
    cursor += adv;
  });
  return { d: parts.join(""), width: cursor - x - trackingEm * size };
}

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}\n</svg>\n`;

function write(path, content) {
  mkdirSync(dirname(out(path)), { recursive: true });
  writeFileSync(out(path), content);
  console.log("  ✓", path);
}

function png(path, svgText, width) {
  const img = new Resvg(svgText, { fitTo: { mode: "width", value: width } }).render().asPng();
  write(path, img);
}

console.log("Sketchema brand assets");

// 1. Mark
const markSvg = svg(64, 64, tile("sk-tile"));
write("docs/brand/logo-mark.svg", markSvg);
write("frontend/public/favicon.svg", markSvg);
png("docs/brand/logo-mark-512.png", markSvg, 512);

// 2. Monochrome mark (currentColor) for docs, stickers, single-color print.
write(
  "docs/brand/logo-mark-mono.svg",
  svg(64, 64, markArt({ fill: "none", header: "currentColor", row: "currentColor", line: "currentColor" })
    .replace(/<rect x="(7|30)" y="(12|34)" width="27" height="19" rx="4" fill="none"\/>/g,
      (_m, x, y) => `<rect x="${+x + 1}" y="${+y + 1}" width="25" height="17" rx="3.2" stroke="currentColor" stroke-width="2"/>`)),
);

// 3. Wordmarks (mark + "sketchema")
const fontSize = 40;
const xHeight = (semibold.tables.os2.sxHeight / semibold.unitsPerEm) * fontSize;
const baseline = 32 + xHeight / 2;
const word = textPath(semibold, "sketchema", fontSize, 80, baseline, -0.02);
const wordW = Math.ceil(80 + word.width + 2);
for (const [variant, color] of [["light", COLORS.ink], ["dark", COLORS.paper]]) {
  write(`docs/brand/logo-wordmark-${variant}.svg`, svg(wordW, 64, `${tile(`sk-tile-${variant}`)}\n  <path d="${word.d}" fill="${color}"/>`));
}

// 4. macOS-style app icon: 824px tile centered on a 1024 canvas with soft shadow.
const iconSvg = svg(
  1024,
  1024,
  `
  <defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#000" flood-opacity="0.32"/>
  </filter></defs>
  <g filter="url(#sh)">${tile("sk-icon", "translate(100 100) scale(12.875)")}</g>`,
);
write("docs/brand/appicon.svg", iconSvg);
png("build/appicon.png", iconSvg, 1024);

// 5. GitHub social preview (1280×640)
const tag = textPath(regular, "Write SQL. See the schema. Offline and open source.", 30, 0, 0, -0.005);
const bigSize = 96;
const bigXh = (semibold.tables.os2.sxHeight / semibold.unitsPerEm) * bigSize;
const big = textPath(semibold, "sketchema", bigSize, 0, 0, -0.025);
const groupW = 150 + 36 + big.width;
const gx = (1280 - groupW) / 2;
const dots = [];
for (let x = 20; x < 1280; x += 32) for (let y = 20; y < 640; y += 32) dots.push(`M${x} ${y}h0.01`);
const socialSvg = svg(
  1280,
  640,
  `
  <defs><radialGradient id="glow" cx="640" cy="300" r="620" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#1c2252"/><stop offset="1" stop-color="#0b0e1a"/>
  </radialGradient></defs>
  <rect width="1280" height="640" fill="url(#glow)"/>
  <path d="${dots.join("")}" stroke="#262c4a" stroke-width="3" stroke-linecap="round"/>
  ${tile("sk-social", `translate(${gx} 215) scale(2.34375)`)}
  <path d="${big.d}" fill="${COLORS.paper}" transform="translate(${gx + 186} ${290 + bigXh / 2})"/>
  <path d="${tag.d}" fill="#8e95b2" transform="translate(${(1280 - tag.width) / 2} 470)"/>`,
);
write("docs/brand/social-preview.svg", socialSvg);
png("docs/brand/social-preview.png", socialSvg, 1280);
