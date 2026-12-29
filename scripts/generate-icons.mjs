// Génère le logo et les icônes (jeu et site public) à partir d'un SVG décrit ici.
// Usage : pnpm icons
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

// sharp est une dépendance de Next, pas du projet : on la résout depuis le paquet next.
const requireFromProject = createRequire(import.meta.url);
const sharp = createRequire(requireFromProject.resolve("next/package.json"))(
  "sharp",
);

const FIELD = "#12503a";
const INK = "#071a14";
const CARD = "#0d1a24";
const CHALK = "#f7f1dc";
const PITCH = "#37d67f";
const GOLD = "#f2c14e";
const RARE = "#2f7fe0";
const EPIC = "#6d3bd1";

/** Contour du ballon, bouts serrés mais pas pointus. */
const BALL =
  "M31.5 46C31.5 38.87 38.9 34.5 50 34.5S68.5 38.87 68.5 46 61.1 57.5 50 57.5 31.5 53.13 31.5 46Z";

/** Une carte du jeu : le cadre de sa rareté, puis son fond de nuit. */
const card = (angle, frame, content = "") =>
  `<g transform="rotate(${angle} 50 118)"><rect x="27" y="16" width="46" height="66" rx="4" fill="${frame}" stroke="${INK}" stroke-width="2.4"/><rect x="30.4" y="19.4" width="39.2" height="59.2" rx="2" fill="${CARD}"/>${content}</g>`;

/** Ballon de rugby : bouts de couleur et deux coutures en long, sans lacets. */
const ball = `<g transform="rotate(-32 50 46)"><clipPath id="ballon"><path d="${BALL}"/></clipPath><g clip-path="url(#ballon)"><path d="${BALL}" fill="${CHALK}"/><path d="M29 32h10.3q3.7 14 0 28H29zM71 32H60.7q-3.7 14 0 28H71z" fill="${PITCH}"/><path d="M31.5 46q18.5-8.3 37 0M31.5 46q18.5 12 37 0" fill="none" stroke="${INK}" stroke-width="1.9"/></g><path d="${BALL}" fill="none" stroke="${INK}" stroke-width="2.6"/></g>`;

const legendary = `<path d="M34 70.5h20" stroke="${GOLD}" stroke-width="3.2"/><path d="M34 75.5h12" stroke="#93a4ad" stroke-width="2"/><circle cx="60" cy="24" r="2" fill="${GOLD}"/>${ball}`;

/**
 * Le logo : une main de trois cartes, rare, épique et légendaire. `scale` réduit
 * le motif des icônes « maskable » : la carte du milieu tient dans la zone sûre,
 * les deux autres peuvent être rognées par un masque rond.
 */
function logoSvg(size, { scale = 1, rounded = true } = {}) {
  const radius = rounded ? 22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><clipPath id="icone"><rect width="100" height="100" rx="${radius}"/></clipPath><g clip-path="url(#icone)"><rect width="100" height="100" fill="${FIELD}"/><g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${card(-21, RARE)}${card(21, EPIC)}${card(0, GOLD, legendary)}</g></g></svg>\n`;
}

/**
 * Pastille des notifications d'Android, qui n'en garde que la transparence : le
 * ballon seul, en blanc, coutures et bouts percés.
 */
const BADGE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="28 24 44 44"><mask id="perce"><rect x="28" y="24" width="44" height="44" fill="#fff"/><g transform="rotate(-32 50 46)" fill="none" stroke="#000" stroke-width="2.4"><path d="M31.5 46q18.5-8.3 37 0M31.5 46q18.5 12 37 0M39.3 32q3.7 14 0 28M60.7 32q-3.7 14 0 28"/></g></mask><g mask="url(#perce)"><path d="${BALL}" transform="rotate(-32 50 46)" fill="#fff"/></g></svg>`;

const ICONS = [
  { file: "icon-192.png", size: 192 },
  { file: "icon-512.png", size: 512 },
  { file: "icon-maskable-512.png", size: 512, scale: 0.86, rounded: false },
  { file: "apple-touch-icon.png", size: 180, rounded: false },
];

await mkdir("public/icons", { recursive: true });
for (const { file, size, ...options } of ICONS) {
  await sharp(Buffer.from(logoSvg(size, options)))
    .png()
    .toFile(`public/icons/${file}`);
}
await sharp(Buffer.from(BADGE), { density: 300 })
  .resize(96, 96)
  .png()
  .toFile("public/icons/badge-96.png");
await writeFile("src/app/icon.svg", logoSvg(64));
// Le site public a le même logo, en-tête et données structurées comprises.
await writeFile("site/public/favicon.svg", logoSvg(512));
console.log(`${ICONS.length} icônes générées.`);
