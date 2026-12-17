// After the build: the static page behind every duel link, so X can show its own preview.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { STRINGS } from '../src/i18n/strings.ts';
import { CHALLENGE, GAME_NAME, SITE_URL } from '../src/links.ts';
import { CHALLENGE_PAGE } from '../src/share/challenge.ts';

const dist = new URL('../dist/', import.meta.url);
const shell = readFileSync(new URL('index.html', dist), 'utf8');
const block = /<!-- share:start -->[\s\S]*<!-- share:end -->/;
if (!block.test(shell)) throw new Error('index.html lost its share block');

const en = STRINGS.en;
// The pairs to beat and the languages travel in the link, not in the page.
const meta = [
  ['property', 'og:type', 'website'],
  ['property', 'og:site_name', GAME_NAME],
  ['property', 'og:title', `${GAME_NAME} · ${CHALLENGE}`],
  ['property', 'og:description', `${en.z.sub}. ${en.share.zDare}.`],
  ['property', 'og:url', `${SITE_URL}${CHALLENGE_PAGE}`],
  ['property', 'og:image', `${SITE_URL}/og/barks.png`],
  ['property', 'og:image:width', '1200'],
  ['property', 'og:image:height', '630'],
  ['property', 'og:image:alt', 'A metal dog tag stamped BARKS CHALLENGE, with twelve flags on it'],
  ['name', 'twitter:card', 'summary_large_image'],
].map(([kind, key, value]) => `<meta ${kind}="${key}" content="${value}" />`).join('\n    ');

const folder = new URL(`.${CHALLENGE_PAGE}`, dist);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('index.html', folder), shell.replace(block, meta));
console.log(`duel page written to dist${CHALLENGE_PAGE}`);
