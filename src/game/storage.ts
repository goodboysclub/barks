import { DECKS, STAGES, type DeckId, type Stage } from '../data/vocab.ts';
import { LANGS, isLang, type Lang } from '../i18n/lang.ts';
import { MAX_SECONDS } from './stopwatch.ts';

/** Best run of one level in one language. `seconds` is unknown for scores saved before the stopwatch. */
export interface Best {
  readonly score: number;
  readonly seconds: number | null;
}

/** Best barks run, and the languages it mixed. */
export interface BarksBest {
  readonly pairs: number;
  readonly langs: readonly Lang[];
}

export interface Saved {
  known: Lang | null;
  target: Lang | null;
  /** True once a first round has been started. */
  played: boolean;
  /** The entry button last taken: with sound, or muted. */
  sound: boolean;
  /** The name the player gave. It goes on his badges and, when he shares a score, in the link. */
  name: string;
  /** Best run per language learned and level, e.g. "fr:1". */
  best: Record<string, Best>;
  barks: BarksBest | null;
}

export const STORAGE_KEY = 'barks:v1';
export const NAME_MAX = 12;
export const MAX_PAIRS = 999;

export const EMPTY: Saved = { known: null, target: null, played: false, sound: true, name: '', best: {}, barks: null };

export const bestKey = (target: Lang, deck: DeckId): string => `${target}:${deck}`;
export const bestOf = (saved: Saved, target: Lang, deck: DeckId): Best | undefined => saved.best[bestKey(target, deck)];

/** Higher score first; at the same score, the faster run. */
export function isBetter(mine: Best, theirs: Best | undefined): boolean {
  if (!theirs || mine.score !== theirs.score) return !theirs || mine.score > theirs.score;
  return mine.seconds !== null && (theirs.seconds === null || mine.seconds < theirs.seconds);
}

/** Languages the player barks in: level 1 finished, whatever the score. */
export const spoken = (saved: Saved): Lang[] => LANGS.filter((lang) => bestOf(saved, lang, 1) !== undefined);

/** Languages with at least one level finished. */
export const started = (saved: Saved): Lang[] => LANGS.filter((lang) => cleared(saved, lang) > 0);

/** Levels finished in a language, out of the five that belong to it. */
export const cleared = (saved: Saved, target: Lang): number => DECKS.filter((deck) => bestOf(saved, target, deck)).length;

/** What barks mixes: every language spoken, except the one the board translates into. */
export const barkLangs = (saved: Saved, known: Lang): Lang[] => spoken(saved).filter((lang) => lang !== known);

/** The level to finish before `stage` opens, or null for the first one. */
export function gateOf(stage: Stage): DeckId | null {
  if (stage === 'barks') return 1;
  const at = DECKS.indexOf(stage);
  return at <= 0 ? null : DECKS[at - 1]!;
}

/** Finishing a level opens the next. Barks open with the first language spoken. */
export function isOpen(saved: Saved, known: Lang, target: Lang, stage: Stage): boolean {
  if (stage === 'barks') return barkLangs(saved, known).length > 0;
  const gate = gateOf(stage);
  return gate === null || bestOf(saved, target, gate) !== undefined || bestOf(saved, target, stage) !== undefined;
}

/** Where to pick up in a language: its first level never finished, then barks. */
export function nextUp(saved: Saved, target: Lang): Stage {
  return STAGES.find((stage) => stage !== 'barks' && bestOf(saved, target, stage) === undefined) ?? 'barks';
}

export function cleanName(raw: string): string {
  return Array.from(raw.replace(/[\p{C}\s]+/gu, ' ').trimStart()).slice(0, NAME_MAX).join('');
}

const within = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

function parseBest(key: string, value: unknown): [string, Best] | null {
  // First version: "en>fr:1" → 6. The score belongs to the language learned.
  const old = /^[a-z]{2}>([a-z]{2}):(.+)$/.exec(key);
  const [lang, deck] = old ? [old[1], old[2]] : key.split(':');
  const known = DECKS.find((d) => String(d) === deck);
  if (!isLang(lang) || known === undefined) return null;
  if (within(value, 0, 7)) return [bestKey(lang, known), { score: value, seconds: null }];
  if (!value || typeof value !== 'object') return null;
  const { score, seconds } = value as Partial<Record<keyof Best, unknown>>;
  if (!within(score, 0, 7)) return null;
  return [bestKey(lang, known), { score, seconds: within(seconds, 1, MAX_SECONDS) ? seconds : null }];
}

function parseBarks(value: unknown): BarksBest | null {
  if (!value || typeof value !== 'object') return null;
  const { pairs, langs } = value as Partial<Record<keyof BarksBest, unknown>>;
  if (!within(pairs, 0, MAX_PAIRS) || !Array.isArray(langs)) return null;
  return { pairs, langs: LANGS.filter((lang) => langs.includes(lang)) };
}

function parse(raw: string | null): Saved {
  if (!raw) return { ...EMPTY, best: {} };
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof Saved, unknown>> | null;
    if (!data || typeof data !== 'object') return { ...EMPTY, best: {} };
    const best: Record<string, Best> = {};
    if (data.best && typeof data.best === 'object') {
      for (const [key, value] of Object.entries(data.best)) {
        const entry = parseBest(key, value);
        if (entry && isBetter(entry[1], best[entry[0]])) best[entry[0]] = entry[1];
      }
    }
    const known = isLang(data.known) ? data.known : null;
    const target = isLang(data.target) && data.target !== known ? data.target : null;
    return {
      known, target, best,
      played: data.played === true,
      sound: data.sound !== false,
      name: typeof data.name === 'string' ? cleanName(data.name).trim() : '',
      barks: parseBarks(data.barks),
    };
  } catch {
    return { ...EMPTY, best: {} };
  }
}

type Backend = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface Store {
  get(): Saved;
  update(patch: Partial<Saved>): Saved;
  /** Keeps the better run. `improved` says whether this one is the new best. */
  recordRound(target: Lang, deck: DeckId, run: Best): { saved: Saved; improved: boolean };
  /** Keeps the run with more pairs. */
  recordBarks(run: BarksBest): { saved: Saved; improved: boolean };
  reset(): Saved;
}

/** Local storage when it works, memory for the session when it does not. */
export function createStore(open: () => Backend): Store {
  let backend: Backend | null = null;
  let saved: Saved = { ...EMPTY, best: {} };
  try {
    backend = open();
    saved = parse(backend.getItem(STORAGE_KEY));
  } catch {
    backend = null;
  }
  const write = (next: Saved): Saved => {
    saved = next;
    try {
      backend?.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: memory still holds the value.
    }
    return saved;
  };
  return {
    get: () => saved,
    update: (patch) => write({ ...saved, ...patch }),
    recordRound: (target, deck, run) => {
      const key = bestKey(target, deck);
      const improved = isBetter(run, saved.best[key]);
      return { improved, saved: improved ? write({ ...saved, best: { ...saved.best, [key]: run } }) : saved };
    },
    recordBarks: (run) => {
      const improved = run.pairs > (saved.barks?.pairs ?? -1);
      return { improved, saved: improved ? write({ ...saved, barks: run }) : saved };
    },
    reset: () => {
      saved = { ...EMPTY, best: {} };
      try {
        backend?.removeItem(STORAGE_KEY);
      } catch {
        // Nothing stored, nothing to remove.
      }
      return saved;
    },
  };
}
