import { LANGS, type Lang } from '../i18n/lang.ts';
import { ROW_IDS, ROW_META, type Phrases, type RoundNumber, type RowId, type RowMeta } from './rows.ts';
import de from './vocab/de.ts';
import el from './vocab/el.ts';
import en from './vocab/en.ts';
import es from './vocab/es.ts';
import fr from './vocab/fr.ts';
import it from './vocab/it.ts';
import ja from './vocab/ja.ts';
import nl from './vocab/nl.ts';
import pl from './vocab/pl.ts';
import pt from './vocab/pt.ts';
import ru from './vocab/ru.ts';
import zh from './vocab/zh.ts';

export * from './rows.ts';

/** One file per language, so a native speaker can review a single column. */
const RAW: Record<Lang, Phrases> = { en, fr, de, it, es, pt, nl, pl, el, ru, zh, ja };

const CUT = '|';
const shown = (phrases: Phrases) =>
  Object.fromEntries(ROW_IDS.map((id) => [id, phrases[id].replaceAll(CUT, '')])) as Phrases;

/** Every line as it is displayed and spoken, by language. */
export const PHRASES = Object.fromEntries(LANGS.map((lang) => [lang, shown(RAW[lang])])) as Record<Lang, Phrases>;

/** Splits on spaces and keeps punctuation with the word before it, French spacing included. */
export function tokenize(phrase: string): string[] {
  const words: string[] = [];
  for (const part of phrase.split(' ')) {
    if (words.length > 0 && !/[\p{L}\p{N}]/u.test(part)) words[words.length - 1] += ` ${part}`;
    else words.push(part);
  }
  return words;
}

/** The word tiles of a line. Chinese and Japanese mark their cuts in the data; the rest are cut at spaces. */
export function tilesOf(lang: Lang, id: RowId): string[] {
  const raw = RAW[lang][id];
  return raw.includes(CUT) ? raw.split(CUT) : tokenize(raw);
}

/** A vocabulary line with its text in every language. */
export interface Row extends RowMeta, Record<Lang, string> {}

/**
 * The whole vocabulary. Plain spaces are used before French punctuation;
 * `typo()` makes them non-breaking on display.
 */
export const ROWS: readonly Row[] = ROW_META.map((meta) => ({
  ...meta,
  ...(Object.fromEntries(LANGS.map((lang) => [lang, PHRASES[lang][meta.id]])) as Record<Lang, string>),
}));

const BY_ID = new Map<string, Row>(ROWS.map((row) => [row.id, row]));

export function rowById(id: string): Row {
  const row = BY_ID.get(id);
  if (!row) throw new Error(`Unknown vocabulary row: ${id}`);
  return row;
}

export function rowsOfRound(round: RoundNumber): Row[] {
  return ROWS.filter((row) => row.round === round);
}
