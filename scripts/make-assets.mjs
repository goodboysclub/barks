// Draws the icons and the link previews from the one dog tag. Run: npm run assets
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { COLORS as C } from '../src/brand/tag.ts';
import { LANGS } from '../src/i18n/lang.ts';
import { GAME_STAMP, SITE_HOST } from '../src/links.ts';
import { ROOM, flagSpots } from '../src/share/badge.ts';
import { PREVIEW, challengePreview, clubLabel, svgOf, tagMarkup } from '../src/share/preview.ts';
import { pen } from './svg.mjs';

const out = new URL('../public/', import.meta.url);
mkdirSync(new URL('og/', out), { recursive: true });
for (const file of readdirSync(new URL('og/', out))) rmSync(new URL(`og/${file}`, out));

// ---- icons ----
const iconTag = (size, scale) => tagMarkup(pen, {
  x: size * 0.5 + size * 0.012, y: size * (0.5 - scale * 0.36), scale: (size * scale) / 250, tilt: -8,
  stamps: [{ value: 'B', size: 190, y: 206 }],
});
const square = (size, scale) => svgOf(size, size, `<rect width="${size}" height="${size}" fill="${C.page}"/>${iconTag(size, scale)}`);
const png = (markup, file) => sharp(Buffer.from(markup)).png({ compressionLevel: 9, palette: true }).toFile(fileURLToPath(new URL(file, out)));

writeFileSync(new URL('favicon.svg', out), square(64, 0.78));
await png(square(192, 0.74), 'icon-192.png');
await png(square(512, 0.74), 'icon-512.png');
await png(square(512, 0.56), 'icon-maskable-512.png');
await png(square(180, 0.72), 'apple-touch-icon.png');

// ---- link previews, safe for any timeline ----
// The game's own preview wears the twelve flags on the badge, as the picture a player posts does.
const { width, height } = PREVIEW;
const home = svgOf(width, height, `<rect width="${width}" height="${height}" fill="${C.page}"/>
  <rect y="20" width="${width}" height="88" fill="${C.recess}"/><rect y="16" width="${width}" height="88" fill="${C.strap}"/>
  <rect y="16" width="${width}" height="3" fill="${C.strapEdge}"/><rect y="101" width="${width}" height="3" fill="${C.strapEdge}"/>
  ${tagMarkup(pen, { x: 280, y: 168, scale: 1.52, tilt: -4, stamps: [{ value: GAME_STAMP, size: 46, y: 140 }], flags: flagSpots(LANGS, ROOM.bottom).spots })}
  ${pen.text('you can order a coffee in Berlin.', { size: 60, x: 530, y: 290, fill: C.ink, room: 610 })}
  ${pen.text('can you bark?', { size: 128, x: 530, y: 410, fill: C.accent, room: 610 })}
  ${pen.text(SITE_HOST, { font: 'body', size: 30, x: 530, y: 492, fill: C.ink })}
  ${clubLabel(pen, GAME_STAMP)}`);

const jobs = [
  png(home, 'og/home.png'),
  // What a shared score shows where nothing draws the sender's own badge.
  png(challengePreview(pen, null), 'og/barks.png'),
];
await Promise.all(jobs);
console.log(`icons and ${jobs.length} link previews written to public/`);
