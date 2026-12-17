/** Who says the line: the handler gives it, or the pup answers. */
export type Speaker = 'sir' | 'pup';
export type RoundNumber = 1 | 2 | 3 | 4;
/** A playable deck: one of the four rounds, or the mixed "fetch" round. */
export type DeckId = RoundNumber | 'fetch';
/** A stop on the leash: a deck, or the endless matching game at the end. */
export type Stage = DeckId | 'barks';

export const ROW_IDS = [
  'bark', 'yes', 'sit', 'here', 'paw', 'show',
  'heel', 'stay', 'down', 'look', 'knees', 'speak',
  'please', 'more', 'slower', 'harder', 'permission', 'thanks',
  'boots', 'mouth', 'beg', 'wait', 'locked', 'yours',
] as const;
export type RowId = (typeof ROW_IDS)[number];

/** One language's column of the vocabulary. A missing line is a type error. */
export type Phrases = Record<RowId, string>;

export interface RowMeta {
  readonly id: RowId;
  readonly round: RoundNumber;
  readonly speaker: Speaker;
}

const sir = (id: RowId, round: RoundNumber): RowMeta => ({ id, round, speaker: 'sir' });
const pup = (id: RowId, round: RoundNumber): RowMeta => ({ id, round, speaker: 'pup' });

export const ROW_META: readonly RowMeta[] = [
  pup('bark', 1), pup('yes', 1), sir('sit', 1), sir('here', 1), sir('paw', 1), sir('show', 1),
  sir('heel', 2), sir('stay', 2), sir('down', 2), sir('look', 2), sir('knees', 2), sir('speak', 2),
  pup('please', 3), pup('more', 3), pup('slower', 3), pup('harder', 3), pup('permission', 3), pup('thanks', 3),
  sir('boots', 4), sir('mouth', 4), sir('beg', 4), sir('wait', 4), pup('locked', 4), pup('yours', 4),
];

export const BARK_ID: RowId = 'bark';
export const ROUNDS: readonly RoundNumber[] = [1, 2, 3, 4];
export const DECKS: readonly DeckId[] = [1, 2, 3, 4, 'fetch'];
/** The leash, in order. */
export const STAGES: readonly Stage[] = [1, 2, 3, 4, 'fetch', 'barks'];

/** The row rebuilt from word tiles in question seven. */
export const RECALL: Record<RoundNumber, RowId> = { 1: 'paw', 2: 'knees', 3: 'permission', 4: 'locked' };
