// The one thing the site cannot serve as plain files: what a duel link shows where it is posted.
// Cloudflare serves the built game from dist/ without running this; wrangler.toml names the two addresses it runs for.
import latin from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff';
import latinExt from '@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-700-normal.woff';
import cyrillic from '@fontsource/roboto-condensed/files/roboto-condensed-cyrillic-700-normal.woff';
import greek from '@fontsource/roboto-condensed/files/roboto-condensed-greek-700-normal.woff';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import renderer from '@resvg/resvg-wasm/index_bg.wasm';
import opentype from 'opentype.js';
import logoArt from '../src/brand/gbc/logo_inline.svg';
import { outliner } from '../src/share/outline.ts';
import { challengePreview, logoFrom, type Pen } from '../src/share/preview.ts';
import { handler } from './handler.ts';

let pen: Promise<Pen> | undefined;

/** The renderer and the fonts are loaded once, by the first picture asked for. */
const ready = () => (pen ??= initWasm(renderer).then(() => ({
  // The faces the game stamps its badges with: Latin first, then Greek and Cyrillic. Nothing here is set in the body face.
  ...outliner({ stamp: [latin, latinExt, greek, cyrillic].map((bytes) => opentype.parse(bytes)), body: [] }),
  logo: logoFrom(logoArt),
})));

export default handler({
  // Every sign is already an outline, so the renderer needs no font of its own.
  draw: async (challenge) => new Uint8Array(new Resvg(challengePreview(await ready(), challenge), { font: { loadSystemFonts: false } }).render().asPng()),
  kept: () => caches.default,
});
