import { describe, expect, it } from 'vitest';
import { PRAISE, STREAK_PRAISE } from '../src/data/praise.ts';
import { BARK_ID, DECKS, RECALL, ROWS, rowById, rowsOfRound, tilesOf, tokenize, type DeckId } from '../src/data/vocab.ts';
import { LANGS, UNSPACED, type Lang } from '../src/i18n/lang.ts';
import { seeded } from '../src/game/rng.ts';
import {
  createRound, currentQuestion, isNewPraise, isReady, isStreak, praiseOf, recallOf, reduce, reviewsLeft, scoreOf,
  type Action, type RoundState, type TilesQuestion,
} from '../src/game/round.ts';

const DIRECTIONS = LANGS.flatMap((known) => LANGS.filter((l) => l !== known).map((target) => [known, target] as [Lang, Lang]));
const SEEDS = [1, 2, 3];

const run = (state: RoundState, ...actions: Action[]) => actions.reduce(reduce, state);

/** Puts an answer on the table without checking it. */
function fill(state: RoundState, right: boolean): RoundState {
  const q = currentQuestion(state);
  if (q.kind === 'choice') {
    const option = right ? q.correctId : q.options.find((o) => o.id !== q.correctId)!.id;
    return reduce(state, { type: 'select', id: option });
  }
  const order = q.words.map((word, i) => q.bank.find((t) => t.id === `w${i}` && t.text === word)!.id);
  return (right ? order : [...order].reverse()).reduce((s, id) => reduce(s, { type: 'place', id }), state);
}
const answer = (state: RoundState, right = true) => run(fill(state, right), { type: 'check' });
const step = (state: RoundState, right = true) => run(answer(state, right), { type: 'next' });

describe.each(DIRECTIONS)('%s to %s', (known, target) => {
  it.each(DECKS)('round %s asks seven solvable questions', (deck) => {
    for (const seed of SEEDS) {
      const state = createRound(known, target, deck, seeded(seed));
      for (const set of [state.questions, state.retries]) {
        expect(set).toHaveLength(7);
        set.forEach((q, i) => {
          expect(q.kind).toBe(i === 6 ? 'tiles' : 'choice');
          const row = rowById(q.rowId);
          expect(q.source).toBe(row[known]);
          expect(q.answer).toBe(row[target]);
          if (q.kind === 'tiles') return;
          expect(q.options).toHaveLength(3);
          expect(new Set(q.options.map((o) => o.text)).size).toBe(3);
          expect(new Set(q.options.map((o) => o.id)).size).toBe(3);
          // Exactly one valid choice, whether judged by id or by spelling.
          expect(q.options.filter((o) => o.id === q.correctId)).toHaveLength(1);
          if (q.isBark) {
            // The bark to find, the one the player knows, and one stranger.
            expect(q.mode).toBe('read');
            expect(q.options.map((o) => o.lang)).toEqual(expect.arrayContaining([known, target]));
            expect(q.options.every((o) => o.text === row[o.lang] && o.id === o.lang)).toBe(true);
            expect(q.correctId).toBe(target);
          } else {
            // Read: answered in the new language. Heard: answered with what it means.
            const shown = q.mode === 'listen' ? known : target;
            const pool = rowsOfRound(row.round).filter((r) => r.id !== BARK_ID).map((r) => r[shown]);
            expect(q.options.every((o) => o.lang === shown && pool.includes(o.text))).toBe(true);
            expect(q.options.filter((o) => o.text === row[shown])).toHaveLength(1);
          }
        });
        // One question of the seven is heard, and it is never the bark.
        const heard = set.filter((q) => q.kind === 'choice' && q.mode === 'listen');
        expect(heard).toHaveLength(1);
        expect(heard[0]!.rowId).not.toBe(BARK_ID);
      }
      expect(state.questions.findIndex((q) => q.kind === 'choice' && q.mode === 'listen'))
        .toBe(state.retries.findIndex((q) => q.kind === 'choice' && q.mode === 'listen'));
    }
  });

  it.each([1, 2, 3, 4] as const)('round %s keeps the order of its rows and recalls the right one', (deck) => {
    const state = createRound(known, target, deck, seeded(9));
    expect(state.questions.slice(0, 6).map((q) => q.rowId)).toEqual(rowsOfRound(deck).map((r) => r.id));
    expect(state.questions[6]!.rowId).toBe(recallOf(deck, target).id);
    // The usual closing line, unless the language says it in a single word.
    if (!UNSPACED.includes(target)) expect(recallOf(deck, target).id).toBe(RECALL[deck]);
  });

  it.each(DECKS)('round %s starts its tiles out of order, with decoys up to five', (deck) => {
    for (const seed of SEEDS) {
      const state = createRound(known, target, deck, seeded(seed));
      for (const q of [state.questions[6], state.retries[6]] as TilesQuestion[]) {
        expect(q.words.length).toBeGreaterThan(1);
        expect(q.words.join(UNSPACED.includes(target) ? '' : ' ')).toBe(q.answer);
        expect(q.words).toEqual(tilesOf(target, q.rowId));
        expect(q.bank).toHaveLength(Math.max(5, q.words.length));
        const inBank = q.bank.filter((t) => t.id.startsWith('w')).map((t) => t.text);
        expect([...inBank].sort()).toEqual([...q.words].sort());
        expect(inBank).not.toEqual(q.words);
        const letters = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const decoys = q.bank.filter((t) => t.id.startsWith('d')).map((t) => letters(t.text));
        expect(decoys.filter((d) => q.words.map(letters).includes(d))).toEqual([]);
      }
    }
  });

  it('a clean round scores seven, with no review', () => {
    let state = createRound(known, target, 1, seeded(3));
    for (let i = 0; i < 7; i += 1) state = step(state);
    expect(state.phase).toBe('done');
    expect(scoreOf(state)).toBe(7);
  });

  it('a hopeless round scores zero, reviews each question once, then ends', () => {
    let state = createRound(known, target, 4, seeded(4));
    for (let i = 0; i < 7; i += 1) state = step(state, false);
    expect(state.phase).toBe('review');
    expect([...state.queue].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    for (let i = 0; i < 7; i += 1) {
      expect(reviewsLeft(state)).toBe(7 - i);
      state = step(state, false);
    }
    expect(state.phase).toBe('done');
    expect(scoreOf(state)).toBe(0);
  });
});

describe('tokenize', () => {
  it('keeps punctuation with the word before it', () => {
    expect(tokenize('Donne la patte !')).toEqual(['Donne', 'la', 'patte !']);
    expect(tokenize('Je peux jouir, Monsieur ?')).toEqual(['Je', 'peux', 'jouir,', 'Monsieur ?']);
    expect(tokenize('À genoux !')).toEqual(['À', 'genoux !']);
    expect(tokenize('May I cum, Sir?')).toEqual(['May', 'I', 'cum,', 'Sir?']);
    for (const row of ROWS) for (const l of LANGS) expect(tokenize(row[l]).join(' ')).toBe(row[l]);
  });

  it('cuts Chinese and Japanese where the data says, into tiles that rebuild the line', () => {
    expect(tilesOf('zh', 'paw')).toEqual(['把', '爪子', '给我！']);
    for (const lang of UNSPACED) {
      for (const row of ROWS) {
        const tiles = tilesOf(lang, row.id);
        expect(tiles.join('')).toBe(row[lang]);
        expect(row[lang]).not.toContain('|');
        expect(tiles.every((tile) => tile.length > 0)).toBe(true);
      }
      for (const deck of [1, 2, 3, 4] as const) expect(tilesOf(lang, recallOf(deck, lang).id).length).toBeGreaterThan(1);
    }
  });
});

describe('answering', () => {
  const fresh = (deck: DeckId = 1) => createRound('en', 'fr', deck, seeded(5));

  it('cannot check an empty answer and lets the player change their mind', () => {
    let state = fresh();
    expect(isReady(state)).toBe(false);
    expect(reduce(state, { type: 'check' })).toBe(state);
    state = run(state, { type: 'select', id: 'en' }, { type: 'select', id: 'fr' });
    expect(isReady(state)).toBe(true);
    expect(reduce(state, { type: 'check' }).correct).toBe(true);
  });

  it('locks on check and ignores double submissions', () => {
    const checked = answer(fresh(), false);
    expect(checked.status).toBe('checked');
    expect(reduce(checked, { type: 'check' })).toBe(checked);
    expect(reduce(checked, { type: 'select', id: 'fr' })).toBe(checked);
    expect(reduce(checked, { type: 'hint' })).toBe(checked);
    const next = reduce(checked, { type: 'next' });
    expect(next.position).toBe(1);
    expect(reduce(next, { type: 'next' })).toBe(next);
  });

  it('rejects unknown answers', () => {
    const state = fresh();
    expect(reduce(state, { type: 'select', id: 'nope' })).toBe(state);
    expect(reduce(state, { type: 'place', id: 'w0' })).toBe(state);
  });

  it('counts a hinted answer as assisted, even when it is right', () => {
    const state = answer(reduce(fresh(), { type: 'hint' }));
    expect(state.correct).toBe(true);
    expect(state.marks[0]).toBe('assisted');
    expect(scoreOf(state)).toBe(0);
    expect(state.combo).toBe(0);
  });

  it('never lets a review change the score, and polishes what is fixed', () => {
    let state = step(fresh(), false);
    state = step(reduce(state, { type: 'hint' }));
    for (let i = 2; i < 7; i += 1) state = step(state);
    expect(scoreOf(state)).toBe(5);
    expect([...state.queue].sort()).toEqual([0, 1]);
    const first = state.queue[0]!;
    state = step(state, true);
    expect(state.polished[first]).toBe(true);
    state = step(state, false);
    expect(state.phase).toBe('done');
    expect(scoreOf(state)).toBe(5);
    expect(reduce(state, { type: 'next' })).toBe(state);
  });

  it('brings a question back in its own format', () => {
    let state = fresh();
    for (let i = 0; i < 6; i += 1) state = step(state);
    state = step(state, false);
    expect(state.phase).toBe('review');
    expect(currentQuestion(state).kind).toBe('tiles');
  });

  it('praises three clean answers in a row, and a mistake resets the run', () => {
    let state = step(step(fresh()));
    state = answer(state);
    expect(isStreak(state)).toBe(true);
    state = reduce(state, { type: 'next' });
    expect(isStreak(state)).toBe(false);
    state = answer(state, false);
    expect(state.combo).toBe(0);
  });

  it('gives praise in the language learned: three lines in turn, then the streak line', () => {
    let state = answer(fresh());
    expect(praiseOf(state)).toEqual(PRAISE.fr[0]);
    expect(isNewPraise(state)).toBe(true);
    state = answer(reduce(state, { type: 'next' }));
    expect(praiseOf(state)).toEqual(PRAISE.fr[1]);
    state = answer(reduce(state, { type: 'next' }));
    expect(praiseOf(state)).toEqual(STREAK_PRAISE.fr);
    state = answer(reduce(state, { type: 'next' }), false);
    expect(praiseOf(state)).toBeNull();
    expect(praiseOf(fresh())).toBeNull();
  });

  it('judges a heard question by its meaning', () => {
    let state = fresh(2);
    while (!(currentQuestion(state).kind === 'choice' && (currentQuestion(state) as { mode: string }).mode === 'listen')) state = step(state);
    const q = currentQuestion(state);
    expect(state.position).toBe(3);
    expect(q.kind === 'choice' && q.options.map((o) => o.text)).toContain(q.source);
    expect(answer(state).correct).toBe(true);
    expect(answer(state, false).correct).toBe(false);
  });
});

describe('tiles', () => {
  const atTiles = () => {
    let state = createRound('en', 'fr', 1, seeded(6));
    for (let i = 0; i < 6; i += 1) state = step(state);
    return state;
  };

  it('needs every slot, fills the first gap, and gives tiles back', () => {
    let state = run(atTiles(), { type: 'place', id: 'w0' }, { type: 'place', id: 'd0' });
    expect(isReady(state)).toBe(false);
    state = run(state, { type: 'place', id: 'w2' });
    expect(isReady(state)).toBe(true);
    expect(reduce(state, { type: 'place', id: 'w1' })).toBe(state);
    state = reduce(state, { type: 'unplace', id: 'd0' });
    expect(state.slots).toEqual(['w0', null, 'w2']);
    state = run(state, { type: 'place', id: 'w1' }, { type: 'check' });
    expect(state.correct).toBe(true);
  });

  it('accepts duplicate words in either order', () => {
    const state = atTiles();
    const question: TilesQuestion = {
      ...(state.questions[6] as TilesQuestion),
      words: ['bon', 'bon', 'chien'],
      bank: [{ id: 'w2', text: 'chien' }, { id: 'w0', text: 'bon' }, { id: 'w1', text: 'bon' }],
    };
    const doubled: RoundState = { ...state, questions: [...state.questions.slice(0, 6), question], slots: [null, null, null] };
    const swapped = run(doubled, { type: 'place', id: 'w1' }, { type: 'place', id: 'w0' }, { type: 'place', id: 'w2' }, { type: 'check' });
    expect(swapped.correct).toBe(true);
  });
});

describe('fetch', () => {
  it('draws six different rows from all rounds and recalls one of them', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 60; seed += 1) {
      const state = createRound('de', 'fr', 'fetch', seeded(seed));
      const ids = state.questions.slice(0, 6).map((q) => q.rowId);
      expect(new Set(ids).size).toBe(6);
      ids.forEach((id) => seen.add(rowById(id).round));
      const recall = state.questions[6]!;
      expect(recall.rowId).not.toBe(BARK_ID);
      if (ids.some((id) => id !== BARK_ID && tokenize(rowById(id).fr).length > 1)) expect(ids).toContain(recall.rowId);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });
});

it('refuses equal languages', () => {
  expect(() => createRound('fr', 'fr', 1)).toThrow();
});
