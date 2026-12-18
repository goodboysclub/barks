// After the build: the static page behind every duel link, so a post can show a preview of its own.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CHALLENGE_PAGE } from '../src/share/challenge.ts';
import { sharePage } from '../src/share/meta.ts';

const dist = new URL('../dist/', import.meta.url);
// The pairs to beat, the languages and the sender's name travel in the link, not in this page:
// where the site is served as plain files, every duel link shows the same picture.
const page = sharePage(readFileSync(new URL('index.html', dist), 'utf8'), null);
if (page === null) throw new Error('index.html lost its share block');

const folder = new URL(`.${CHALLENGE_PAGE}`, dist);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('index.html', folder), page);
console.log(`duel page written to dist${CHALLENGE_PAGE}`);
