import { PHRASES, ROW_META, type RowId } from '../data/vocab.ts';
import type { Lang } from '../i18n/lang.ts';
import { shuffle, type Rng } from './rng.ts';

/** Every number that shapes a run. Tuned with the simulated players in the tests. */
export const RULES = {
  /** Pairs on the board. */
  rows: 5,
  /** Milliseconds on the leash at the start. It never holds more. */
  leash: 15_000,
  /** Given back by a pair on the first level. Each level gives `gainStep` less, never under `gainMin`. */
  gain: 3000,
  gainStep: 250,
  gainMin: 500,
  /** Pairs per level. */
  perLevel: 5,
  /** Taken by a wrong pair. */
  miss: 2000,
  /** Pairs dealt back together, so two new cards are never an obvious pair. */
  refill: 2,
} as const;

export type Side = 'left' | 'right';

export interface Card {
  readonly rowId: RowId;
  readonly lang: Lang;
  readonly text: string;
}

export interface Pick {
  readonly side: Side;
  readonly slot: number;
}

export interface BarksState {
  /** The left column: the language the player speaks. */
  readonly known: Lang;
  /** The right column mixes these. */
  readonly langs: readonly Lang[];
  readonly left: readonly (Card | null)[];
  readonly right: readonly (Card | null)[];
  readonly picked: Pick | null;
  readonly pairs: number;
  readonly misses: number;
  /** `ready` until the first tap: the leash only runs once the player has started. */
  readonly status: 'ready' | 'running' | 'paused' | 'over';
  /** Milliseconds left on the leash at `at`. */
  readonly leash: number;
  readonly at: number;
  /** What the last tap did, so the screen can react. `n` counts the events. */
  readonly last: { readonly kind: 'match' | 'miss'; readonly left: number; readonly right: number; readonly n: number } | null;
  /** Lines matched most recently, kept off the board for a moment. */
  readonly recent: readonly RowId[];
}

export const levelOf = (pairs: number): number => Math.floor(pairs / RULES.perLevel);
export const gainAt = (level: number): number => Math.max(RULES.gainMin, RULES.gain - RULES.gainStep * level);

/** Round 1 first; each level lets the next round in. */
export function poolAt(level: number): RowId[] {
  return ROW_META.filter((row) => row.round <= level + 1).map((row) => row.id);
}

/** Milliseconds left on the leash right now. */
export function remaining(state: BarksState, now: number): number {
  if (state.status !== 'running') return state.leash;
  return Math.max(0, state.leash - Math.max(0, now - state.at));
}

const onBoard = (cards: readonly (Card | null)[]) => cards.filter((card): card is Card => card !== null);

/** Fills every empty slot with new pairs. Left and right are shuffled apart. */
function deal(state: BarksState, rng: Rng): BarksState {
  const gapsLeft = state.left.flatMap((card, i) => (card === null ? [i] : []));
  const gapsRight = state.right.flatMap((card, i) => (card === null ? [i] : []));
  const busy = new Set(onBoard(state.left).map((card) => card.rowId));
  const texts = new Set(onBoard(state.right).map((card) => card.text));
  const free = shuffle(poolAt(levelOf(state.pairs)).filter((id) => !busy.has(id)), rng);
  // Lines just matched come back last.
  const order = [...free.filter((id) => !state.recent.includes(id)), ...free.filter((id) => state.recent.includes(id))];

  const fresh: Card[] = [];
  for (const rowId of order) {
    if (fresh.length === gapsLeft.length) break;
    const lang = shuffle(state.langs, rng).find((candidate) => !texts.has(PHRASES[candidate][rowId]));
    if (!lang) continue;
    texts.add(PHRASES[lang][rowId]);
    fresh.push({ rowId, lang, text: PHRASES[lang][rowId] });
  }
  const left = [...state.left];
  const right = [...state.right];
  shuffle(fresh, rng).forEach((card, i) => {
    left[gapsLeft[i]!] = { rowId: card.rowId, lang: state.known, text: PHRASES[state.known][card.rowId] };
  });
  shuffle(fresh, rng).forEach((card, i) => {
    right[gapsRight[i]!] = card;
  });
  return { ...state, left, right };
}

export function createBarks(known: Lang, langs: readonly Lang[], rng: Rng = Math.random): BarksState {
  const mixed = [...new Set(langs)].filter((lang) => lang !== known);
  if (mixed.length === 0) throw new Error('Barks need a language other than the known one');
  const empty: null[] = Array.from({ length: RULES.rows }, () => null);
  return deal({
    known, langs: mixed, left: empty, right: empty, picked: null,
    pairs: 0, misses: 0, status: 'ready', leash: RULES.leash, at: 0, last: null, recent: [],
  }, rng);
}

/** Ends the run once the leash is out. Call it from the clock. */
export function tick(state: BarksState, now: number): BarksState {
  return state.status === 'running' && remaining(state, now) <= 0 ? { ...state, status: 'over', leash: 0, at: now, picked: null } : state;
}

/** The leash stops while the page is hidden. */
export function pause(state: BarksState, now: number): BarksState {
  return state.status === 'running' ? { ...state, status: 'paused', leash: remaining(state, now), at: now, picked: null } : state;
}

export function resume(state: BarksState, now: number): BarksState {
  return state.status === 'paused' ? { ...state, status: 'running', at: now } : state;
}

/** Pure. Returns the same object when the tap does nothing. */
export function tap(before: BarksState, pick: Pick, now: number, rng: Rng = Math.random): BarksState {
  const state = tick(before, now);
  if (state.status === 'over') return state;
  if (state.status === 'paused') return state;
  const card = state[pick.side][pick.slot];
  if (!card) return state;

  const started: BarksState = state.status === 'ready' ? { ...state, status: 'running', at: now } : state;
  const { picked } = started;
  if (picked === null || picked.side === pick.side) {
    const same = picked !== null && picked.slot === pick.slot;
    return { ...started, picked: same ? null : pick };
  }

  const left = pick.side === 'left' ? pick.slot : picked.slot;
  const right = pick.side === 'right' ? pick.slot : picked.slot;
  const n = (started.last?.n ?? 0) + 1;
  const left0 = remaining(started, now);

  if (started.left[left]!.rowId !== started.right[right]!.rowId) {
    const leash = Math.max(0, left0 - RULES.miss);
    return {
      ...started, picked: null, misses: started.misses + 1, leash, at: now,
      status: leash <= 0 ? 'over' : 'running',
      last: { kind: 'miss', left, right, n },
    };
  }

  const matched = started.left[left]!.rowId;
  const cleared: BarksState = {
    ...started,
    picked: null,
    pairs: started.pairs + 1,
    leash: Math.min(RULES.leash, left0 + gainAt(levelOf(started.pairs))),
    at: now,
    left: started.left.map((c, i) => (i === left ? null : c)),
    right: started.right.map((c, i) => (i === right ? null : c)),
    last: { kind: 'match', left, right, n },
    recent: [...started.recent, matched].slice(-RULES.refill),
  };
  const gaps = cleared.left.filter((c) => c === null).length;
  return gaps >= RULES.refill ? deal(cleared, rng) : cleared;
}
