// After the build: the static page behind every duel link, so X can show its own preview.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { STRINGS } from '../src/i18n/strings.ts';
import { CHALLENGE, SHARE_NAME, SITE_URL } from '../src/links.ts';
import { CHALLENGE_PAGE } from '../src/share/challenge.ts';

const dist = new URL('../dist/', import.meta.url);
const shell = readFileSync(new URL('index.html', dist), 'utf8');
const block = /<!-- share:start -->[\s\S]*<!-- share:end -->/;
if (!block.test(shell)) throw new Error('index.html lost its share block');

const en = STRINGS.en;
// The pairs to beat, the languages and the sender's name travel in the link, not in the page.
// A shared score reads the same in the post, on the card and in this preview: the club, then the challenge.
const meta = [
  ['property', 'og:type', 'website'],
  ['property', 'og:site_name', SHARE_NAME],
  ['property', 'og:title', `${SHARE_NAME} · ${CHALLENGE}`],
  ['property', 'og:description', `${en.z.sub} ${en.share.zDare}.`],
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
