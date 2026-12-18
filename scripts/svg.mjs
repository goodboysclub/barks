// Turns text into outlines so images never depend on installed fonts.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import { outliner } from '../src/share/outline.ts';
import { logoFrom } from '../src/share/preview.ts';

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

/** What the icons and the previews are drawn with: text as outlines, and the Good Boys Club logo exactly as drawn. */
export const pen = {
  ...outliner(FONTS),
  logo: logoFrom(readFileSync(new URL('../src/brand/gbc/logo_inline.svg', import.meta.url), 'utf8')),
};
