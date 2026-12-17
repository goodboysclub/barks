import { PRAISE, STREAK_PRAISE, type Praise } from '../data/praise.ts';
import {
  BARK_ID, RECALL, ROWS, rowById, rowsOfRound, tilesOf,
  type DeckId, type RoundNumber, type Row, type RowId, type Speaker,
} from '../data/vocab.ts';
import { LANGS, type Lang } from '../i18n/lang.ts';
import { shuffle, type Rng } from './rng.ts';

export const QUESTIONS = 7;
export const TILE_COUNT = 5;
/** The bark question offers this many spellings, the right one included. */
export const BARK_CHOICES = 3;
/** Where the listening question sits when it can. Tried in this order. */
const LISTEN_AT = [3, 2, 4, 1, 5, 0];

export interface Option {
  readonly id: string;
  readonly text: string;
  readonly lang: Lang;
}

export interface Tile {
  readonly id: string;
  readonly text: string;
}

interface QuestionBase {
  readonly rowId: RowId;
  readonly speaker: Speaker;
  /** The line in the language the player speaks. */
  readonly source: string;
  /** The same line in the language being learned. */
  readonly answer: string;
}

export interface ChoiceQuestion extends QuestionBase {
  readonly kind: 'choice';
  /**
   * `read`: the line is shown in the known language and answered in the new one.
   * `listen`: the line is heard in the new language and answered with its meaning.
   */
  readonly mode: 'read' | 'listen';
  readonly isBark: boolean;
  readonly options: readonly Option[];
  readonly correctId: string;
}

export interface TilesQuestion extends QuestionBase {
  readonly kind: 'tiles';
  /** Expected words, in order. */
  readonly words: readonly string[];
  /** Shuffled tiles: every expected word plus decoys. */
  readonly bank: readonly Tile[];
}

export type Question = ChoiceQuestion | TilesQuestion;

/** Result of the first answer to each of the seven questions. */
export type Mark = 'clean' | 'missed' | 'assisted';

export interface RoundState {
  readonly known: Lang;
  readonly target: Lang;
  readonly deck: DeckId;
  readonly questions: readonly Question[];
  /** Reshuffled copies with fresh decoys, used if the question needs a second visit. */
  readonly retries: readonly Question[];
  /** Random order in which missed questions come back. */
  readonly retryOrder: readonly number[];
  readonly phase: 'main' | 'review' | 'done';
  /** Position in the seven questions, or in the review queue. */
  readonly position: number;
  readonly queue: readonly number[];
  readonly marks: readonly (Mark | null)[];
  /** Missed studs polished during review. */
  readonly polished: readonly boolean[];
  readonly status: 'answering' | 'checked';
  readonly selected: string | null;
  readonly slots: readonly (string | null)[];
  readonly hinted: boolean;
  readonly correct: boolean | null;
  readonly combo: number;
  readonly praised: number;
}

export type Action =
  | { type: 'select'; id: string }
  | { type: 'place'; id: string }
  | { type: 'unplace'; id: string }
  | { type: 'hint' }
  | { type: 'check' }
  | { type: 'next' };

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function makeChoice(row: Row, known: Lang, target: Lang, rng: Rng, listen: boolean): ChoiceQuestion {
  const base = { kind: 'choice', rowId: row.id, speaker: row.speaker, source: row[known], answer: row[target] } as const;
  if (row.id === BARK_ID) {
    // The bark to find, the one the player already knows, and a stranger.
    const stranger = shuffle(LANGS.filter((lang) => lang !== known && lang !== target), rng).slice(0, BARK_CHOICES - 2);
    const options = [target, known, ...stranger].map((lang) => ({ id: lang, text: row[lang], lang }));
    return { ...base, mode: 'read', isBark: true, correctId: target, options: shuffle(options, rng) };
  }
  const shown = listen ? known : target;
  const others = rowsOfRound(row.round).filter((r) => r.id !== row.id && r.id !== BARK_ID && r[shown] !== row[shown]);
  const wrong = shuffle(others, rng).slice(0, 2);
  const options = [row, ...wrong].map((r) => ({ id: r.id, text: r[shown], lang: shown }));
  return { ...base, mode: listen ? 'listen' : 'read', isBark: false, correctId: row.id, options: shuffle(options, rng) };
}

function makeTiles(row: Row, known: Lang, target: Lang, rng: Rng): TilesQuestion {
  const words = tilesOf(target, row.id);
  const taken = new Set(words.map(bare));
  const decoys: string[] = [];
  const pool = rowsOfRound(row.round)
    .filter((r) => r.id !== row.id && r.id !== BARK_ID)
    .flatMap((r) => tilesOf(target, r.id));
  for (const word of shuffle(pool, rng)) {
    if (words.length + decoys.length >= TILE_COUNT) break;
    if (taken.has(bare(word))) continue;
    taken.add(bare(word));
    decoys.push(word);
  }
  const tiles: Tile[] = [
    ...words.map((text, i) => ({ id: `w${i}`, text })),
    ...decoys.map((text, i) => ({ id: `d${i}`, text })),
  ];
  let bank = shuffle(tiles, rng);
  const inBank = bank.filter((t) => t.id.startsWith('w')).map((t) => t.text);
  // Never hand over the sentence already in order.
  if (words.length > 1 && inBank.every((text, i) => text === words[i])) bank = [...bank].reverse();
  return { kind: 'tiles', rowId: row.id, speaker: row.speaker, source: row[known], answer: row[target], words, bank };
}

/**
 * The line a level ends on, pieced together from word tiles. Where the usual one is a single
 * word in the language learned (Japanese "お手！"), the longest line of the level takes its place.
 */
export function recallOf(deck: RoundNumber, target: Lang): Row {
  const usual = rowById(RECALL[deck]);
  const count = (row: Row) => tilesOf(target, row.id).length;
  if (count(usual) > 1) return usual;
  return rowsOfRound(deck).filter((row) => row.id !== BARK_ID).reduce((best, row) => (count(row) > count(best) ? row : best), usual);
}

function pickRows(deck: DeckId, target: Lang, rng: Rng): { rows: Row[]; recall: Row } {
  if (deck !== 'fetch') return { rows: rowsOfRound(deck), recall: recallOf(deck, target) };
  const rows = shuffle(ROWS, rng).slice(0, QUESTIONS - 1);
  const buildable = (r: Row) => r.id !== BARK_ID && tilesOf(target, r.id).length > 1;
  const recall = shuffle(rows.filter(buildable), rng)[0] ?? shuffle(ROWS.filter(buildable), rng)[0]!;
  return { rows, recall };
}

export function createRound(known: Lang, target: Lang, deck: DeckId, rng: Rng = Math.random): RoundState {
  if (known === target) throw new Error('Known and target languages must differ');
  const { rows, recall } = pickRows(deck, target, rng);
  // One question per round is heard instead of read. Never the bark.
  const heard = LISTEN_AT.find((i) => rows[i] !== undefined && rows[i].id !== BARK_ID);
  const build = () => [
    ...rows.map((row, i) => makeChoice(row, known, target, rng, i === heard)),
    makeTiles(recall, known, target, rng),
  ];
  const questions = build();
  return {
    known, target, deck, questions,
    retries: build(),
    retryOrder: shuffle(questions.map((_, i) => i), rng),
    phase: 'main', position: 0, queue: [],
    marks: questions.map(() => null),
    polished: questions.map(() => false),
    ...blank(questions[0]!),
    combo: 0, praised: 0,
  };
}

function blank(question: Question) {
  return {
    status: 'answering' as const,
    selected: null,
    slots: question.kind === 'tiles' ? question.words.map(() => null) : [],
    hinted: false,
    correct: null,
  };
}

/** Index, among the seven, of the question on screen. */
export function currentIndex(state: RoundState): number {
  return state.phase === 'main' ? state.position : (state.queue[Math.min(state.position, state.queue.length - 1)] ?? 0);
}

export function currentQuestion(state: RoundState): Question {
  const list = state.phase === 'main' ? state.questions : state.retries;
  return list[currentIndex(state)]!;
}

export function isReady(state: RoundState): boolean {
  if (state.status !== 'answering' || state.phase === 'done') return false;
  const question = currentQuestion(state);
  return question.kind === 'choice' ? state.selected !== null : state.slots.every((slot) => slot !== null);
}

export function scoreOf(state: RoundState): number {
  return state.marks.filter((mark) => mark === 'clean').length;
}

/** Reviews still to answer, the one on screen included until it is checked. */
export function reviewsLeft(state: RoundState): number {
  if (state.phase !== 'review') return 0;
  return state.queue.length - state.position - (state.status === 'checked' ? 1 : 0);
}

/** True right after the third, sixth… clean answer in a row. */
export function isStreak(state: RoundState): boolean {
  return state.phase === 'main' && state.status === 'checked' && state.combo > 0 && state.combo % 3 === 0;
}

/** The praise earned by the answer just checked, or null when it was wrong. */
export function praiseOf(state: RoundState): Praise | null {
  if (state.status !== 'checked' || !state.correct) return null;
  if (isStreak(state)) return STREAK_PRAISE[state.target];
  const lines = PRAISE[state.target];
  return lines[(state.praised - 1) % lines.length] ?? null;
}

/** True while the first three lines of praise are still new and worth translating. */
export function isNewPraise(state: RoundState): boolean {
  return isStreak(state) || state.praised <= PRAISE[state.target].length;
}

function isCorrect(state: RoundState, question: Question): boolean {
  if (question.kind === 'choice') return state.selected === question.correctId;
  // Compare words, not tile ids, so duplicate words are interchangeable.
  return question.words.every((word, i) => question.bank.find((t) => t.id === state.slots[i])?.text === word);
}

function replaceAt<T>(list: readonly T[], index: number, value: T): T[] {
  return list.map((item, i) => (i === index ? value : item));
}

/** Pure. Returns the same object when the action does not apply. */
export function reduce(state: RoundState, action: Action): RoundState {
  if (state.phase === 'done') return state;
  const question = currentQuestion(state);

  if (action.type === 'next') {
    if (state.status !== 'checked') return state;
    return advance(state);
  }
  if (state.status !== 'answering') return state;

  switch (action.type) {
    case 'select':
      if (question.kind !== 'choice' || state.selected === action.id) return state;
      if (!question.options.some((option) => option.id === action.id)) return state;
      return { ...state, selected: action.id };
    case 'place': {
      if (question.kind !== 'tiles' || state.slots.includes(action.id)) return state;
      if (!question.bank.some((tile) => tile.id === action.id)) return state;
      const free = state.slots.indexOf(null);
      return free < 0 ? state : { ...state, slots: replaceAt(state.slots, free, action.id) };
    }
    case 'unplace': {
      const at = state.slots.indexOf(action.id);
      return at < 0 ? state : { ...state, slots: replaceAt(state.slots, at, null) };
    }
    case 'hint':
      return state.hinted ? state : { ...state, hinted: true };
    case 'check':
      return isReady(state) ? check(state, question) : state;
  }
}

function check(state: RoundState, question: Question): RoundState {
  const correct = isCorrect(state, question);
  const index = currentIndex(state);
  const praised = state.praised + (correct ? 1 : 0);
  if (state.phase === 'review') {
    const polished = correct ? replaceAt(state.polished, index, true) : state.polished;
    return { ...state, status: 'checked', correct, polished, praised };
  }
  const mark: Mark = correct ? (state.hinted ? 'assisted' : 'clean') : 'missed';
  return {
    ...state,
    status: 'checked',
    correct,
    praised,
    marks: replaceAt(state.marks, index, mark),
    combo: mark === 'clean' ? state.combo + 1 : 0,
  };
}

function advance(state: RoundState): RoundState {
  const position = state.position + 1;
  if (state.phase === 'main') {
    if (position < state.questions.length) {
      return { ...state, position, ...blank(state.questions[position]!) };
    }
    const queue = state.retryOrder.filter((i) => state.marks[i] !== 'clean');
    if (queue.length === 0) return { ...state, phase: 'done' };
    return { ...state, phase: 'review', queue, position: 0, ...blank(state.retries[queue[0]!]!) };
  }
  if (position < state.queue.length) {
    return { ...state, position, ...blank(state.retries[state.queue[position]!]!) };
  }
  return { ...state, phase: 'done' };
}
