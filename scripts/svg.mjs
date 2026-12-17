// Turns text into outlines so images never depend on installed fonts.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

const load = (file) => {
  const bytes = readFileSync(new URL(`../node_modules/@fontsource/${file}`, import.meta.url));
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};

// Tried in order for each letter: Latin, then Greek and Cyrillic. No Chinese or Japanese here, so the images use flags for those.
const FONTS = {
  stamp: [
    'barlow-condensed/files/barlow-condensed-latin-700-normal.woff',
    'barlow-condensed/files/barlow-condensed-latin-ext-700-normal.woff',
    'roboto-condensed/files/roboto-condensed-greek-700-normal.woff',
    'roboto-condensed/files/roboto-condensed-cyrillic-700-normal.woff',
  ].map(load),
  body: [
    'ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff',
    'ibm-plex-sans/files/ibm-plex-sans-latin-ext-600-normal.woff',
    'ibm-plex-sans/files/ibm-plex-sans-greek-600-normal.woff',
    'ibm-plex-sans/files/ibm-plex-sans-cyrillic-600-normal.woff',
  ].map(load),
};

/** Splits a line into stretches that one font can draw. */
function runs(value, faces) {
  const out = [];
  for (const sign of value) {
    const face = faces.find((f) => f.charToGlyphIndex(sign) > 0) ?? faces[0];
    const last = out.at(-1);
    if (last && last.face === face) last.text += sign;
    else out.push({ face, text: sign });
  }
  return out;
}

/** Text as SVG paths. Shrinks to fit `room` when given. */
export function text(value, { font = 'stamp', size, x, y, fill, anchor = 'start', room = Infinity }) {
  const parts = runs(value, FONTS[font]);
  const measure = (at) => parts.reduce((sum, part) => sum + part.face.getAdvanceWidth(part.text, at), 0);
  const full = measure(size);
  const fitted = full > room ? (size * room) / full : size;
  let left = anchor === 'middle' ? x - measure(fitted) / 2 : anchor === 'end' ? x - measure(fitted) : x;
  return parts.map((part) => {
    const d = part.face.getPath(part.text, left, y, fitted).toPathData(2);
    left += part.face.getAdvanceWidth(part.text, fitted);
    return `<path d="${d}" fill="${fill}"/>`;
  }).join('');
}

const art = (file) => readFileSync(new URL(`../src/brand/gbc/${file}`, import.meta.url), 'utf8');
const inner = (markup) => markup.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

/** The Good Boys Club logo, exactly as drawn, at `height`. */
export function logo(x, y, height) {
  return `<svg x="${x}" y="${y}" width="${(height * 247) / 37}" height="${height}" viewBox="0 0 247 37">${inner(art('logo_inline.svg'))}</svg>`;
}
