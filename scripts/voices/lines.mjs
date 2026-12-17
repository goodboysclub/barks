// Lists every line the handler says out loud: scripts/voices/lines.json.
// One entry per clip: { lang, id, text }. The clip is served at /voice/<lang>/<id>.mp3.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PRAISE, STREAK_PRAISE } from '../../src/data/praise.ts';
import { PHRASES, ROW_IDS } from '../../src/data/vocab.ts';
import { LANGS } from '../../src/i18n/lang.ts';

const lines = LANGS.flatMap((lang) => [
  ...ROW_IDS.map((id) => ({ lang, id, text: PHRASES[lang][id] })),
  ...[...PRAISE[lang], STREAK_PRAISE[lang]].map(({ id, text }) => ({ lang, id, text })),
]);

const out = fileURLToPath(new URL('./lines.json', import.meta.url));
writeFileSync(out, `${JSON.stringify(lines, null, 1)}\n`);
console.log(`${lines.length} lines written to scripts/voices/lines.json`);
