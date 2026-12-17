// Draws the icons and the link previews from the one dog tag. Run: npm run assets
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { flagMarkup } from '../src/brand/flags.ts';
import { COLORS as C, TAG_TALL, plate, punched, ring } from '../src/brand/tag.ts';
import { LANGS } from '../src/i18n/lang.ts';
import { STRINGS } from '../src/i18n/strings.ts';
import { CHALLENGE, GAME_STAMP, SITE_HOST } from '../src/links.ts';
import { ROOM, flagSpots } from '../src/share/badge.ts';
import { logo, text } from './svg.mjs';

const out = new URL('../public/', import.meta.url);
mkdirSync(new URL('og/', out), { recursive: true });
for (const file of readdirSync(new URL('og/', out))) rmSync(new URL(`og/${file}`, out));

const GREEN = C.success;
const INK = '#0F0C0C';
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

function tag({ x, y, scale, tilt = 0, stamps, flags = [], bright = false }) {
  const t = TAG_TALL;
  const loop = ring(t);
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${scale}) translate(${-t.hole.x} ${-t.hole.y})">
    <path d="${loop.loop}" fill="none" stroke="${C.metalEdge}" stroke-width="5"/>
    <path d="${punched(t)}" fill-rule="evenodd" fill="${C.metalEdge}" transform="translate(0 5)"/>
    <path d="${punched(t)}" fill-rule="evenodd" fill="${bright ? C.metalBright : C.metal}"/>
    <path d="${plate(t, 8)}" fill="none" stroke="${C.metalEdge}" stroke-width="1.4"/>
    <path d="${loop.front}" fill="none" stroke="${C.metalEdge}" stroke-width="5"/>
    ${flags.map((spot) => `<rect x="${spot.x - 0.6}" y="${spot.y - 0.6}" width="${spot.width + 1.2}" height="${(spot.width * 2) / 3 + 1.2}" fill="${C.metalEdge}"/>${flagMarkup(spot.lang, spot.x, spot.y, spot.width)}`).join('')}
    ${stamps.map(({ value, size, y: line }) =>
    text(value, { size, x: 100, y: line + 1.2, fill: '#FFFFFF', anchor: 'middle', room: 160 })
      + text(value, { size, x: 100, y: line, fill: C.page, anchor: 'middle', room: 160 })).join('')}
  </g>`;
}

// ---- icons ----
const iconTag = (size, scale) => tag({
  x: size * 0.5 + size * 0.012, y: size * (0.5 - scale * 0.36), scale: (size * scale) / 250, tilt: -8,
  stamps: [{ value: 'B', size: 190, y: 206 }],
});
const square = (size, scale) => svg(size, size, `<rect width="${size}" height="${size}" fill="${C.page}"/>${iconTag(size, scale)}`);
const png = (markup, file) => sharp(Buffer.from(markup)).png({ compressionLevel: 9, palette: true }).toFile(fileURLToPath(new URL(file, out)));

writeFileSync(new URL('favicon.svg', out), square(64, 0.78));
await png(square(192, 0.74), 'icon-192.png');
await png(square(512, 0.74), 'icon-512.png');
await png(square(512, 0.56), 'icon-maskable-512.png');
await png(square(180, 0.72), 'apple-touch-icon.png');

// ---- link previews, safe for any timeline ----
// Both wear the twelve flags on the badge, as the picture a player posts does.
const twelve = flagSpots(LANGS, ROOM.bottom).spots;

function preview({ stamps, bright, lines, named = true }) {
  return svg(1200, 630, `<rect width="1200" height="630" fill="${C.page}"/>
    <rect y="20" width="1200" height="88" fill="${C.recess}"/><rect y="16" width="1200" height="88" fill="${C.strap}"/>
    <rect y="16" width="1200" height="3" fill="${C.strapEdge}"/><rect y="101" width="1200" height="3" fill="${C.strapEdge}"/>
    ${tag({ x: 280, y: 168, scale: 1.52, tilt: -4, stamps, flags: twelve, bright })}
    ${lines.map((l) => text(l.value, { x: 530, room: 610, font: 'stamp', ...l })).join('')}
    ${text(SITE_HOST, { font: 'body', size: 30, x: 530, y: 492, fill: C.ink })}
    <rect y="548" width="1200" height="82" fill="${GREEN}"/>
    ${logo(60, 568, 42)}
    ${named ? text(GAME_STAMP, { size: 50, x: 60 + (42 * 247) / 37 + 18, y: 607, fill: INK }) : ''}`);
}

const challenge = CHALLENGE.toUpperCase().split(' ');

const jobs = [
  png(preview({
    stamps: [{ value: GAME_STAMP, size: 46, y: 140 }],
    lines: [
      { value: 'you can order a coffee in Berlin.', size: 60, y: 290, fill: C.ink },
      { value: 'can you bark?', size: 128, y: 410, fill: C.accent },
    ],
  }), 'og/home.png'),
  png(preview({
    // The preview of a shared score wears the club's label alone, as the card does.
    stamps: challenge.map((value, i) => (i === 0 ? { value, size: 60, y: 128 } : { value, size: 31, y: 160 })), bright: true, named: false,
    lines: [
      { value: 'think you can beat my score?', size: 64, y: 290, fill: C.ink },
      { value: `${STRINGS.en.share.zDare}.`, size: 128, y: 410, fill: C.accent },
    ],
  }), 'og/barks.png'),
];
await Promise.all(jobs);
console.log(`icons and ${jobs.length} link previews written to public/`);
