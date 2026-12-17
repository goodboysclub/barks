import { describe, expect, it } from 'vitest';
import {
  EMPTY, STORAGE_KEY, bestOf, cleanName, cleared, createStore, gateOf, isBetter, isOpen, nextUp, spoken, started, barkLangs,
} from '../src/game/storage.ts';

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}
const stored = (value: unknown) => memory({ [STORAGE_KEY]: typeof value === 'string' ? value : JSON.stringify(value) });

describe('what is kept', () => {
  it('starts empty, with sound proposed first', () => {
    expect(createStore(() => memory()).get()).toEqual(EMPTY);
    expect(EMPTY.sound).toBe(true);
  });

  it('reads a save from the first version: scores move to the language learned, stats are gone', () => {
    const saved = createStore(() => stored({
      known: 'en', target: 'fr', deck: 3, played: true, sound: false, stats: true, name: 'REX',
      best: { 'en>fr:1': 6, 'de>fr:1': 7, 'en>fr:2': 4, 'en>de:fetch': 3, 'en>xx:1': 5, 'en>fr:9': 5, 'en>fr:3': 12 },
    })).get();
    expect(saved).toEqual({
      known: 'en', target: 'fr', played: true, sound: false, name: 'REX', barks: null,
      best: {
        'fr:1': { score: 7, seconds: null },
        'fr:2': { score: 4, seconds: null },
        'de:fetch': { score: 3, seconds: null },
      },
    });
    expect(saved).not.toHaveProperty('stats');
    expect(saved).not.toHaveProperty('deck');
  });

  it('reads its own format back, and drops what makes no sense', () => {
    const backend = memory();
    const store = createStore(() => backend);
    store.update({ known: 'fr', target: 'ja', played: true, name: 'Rex' });
    store.recordRound('ja', 1, { score: 6, seconds: 48 });
    store.recordBarks({ pairs: 31, langs: ['de', 'ja'] });
    expect(createStore(() => backend).get()).toEqual(store.get());

    const odd = createStore(() => stored({
      known: 'fr', target: 'fr', sound: 'yes', name: 42,
      best: { 'ja:1': { score: 6, seconds: -4 }, 'ja:2': { score: 9 }, 'ja:3': 'x', 'zz:1': { score: 3, seconds: 9 } },
      barks: { pairs: 12, langs: ['fr', 'nope', 'de'] },
    })).get();
    expect(odd.target).toBeNull();
    expect(odd.sound).toBe(true);
    expect(odd.name).toBe('');
    expect(odd.best).toEqual({ 'ja:1': { score: 6, seconds: null } });
    expect(odd.barks).toEqual({ pairs: 12, langs: ['fr', 'de'] });
  });

  it.each(['not json', '[]', 'null', '7', '{"best":[]}'])('survives a broken save: %s', (raw) => {
    expect(createStore(() => stored(raw)).get()).toEqual(EMPTY);
  });

  it('falls back to memory when storage is blocked', () => {
    const store = createStore(() => {
      throw new Error('blocked');
    });
    store.update({ name: 'Rex' });
    expect(store.recordRound('fr', 1, { score: 5, seconds: 30 }).improved).toBe(true);
    expect(store.get()).toMatchObject({ name: 'Rex', best: { 'fr:1': { score: 5, seconds: 30 } } });
    const full = createStore(() => ({ ...memory(), setItem: () => { throw new Error('full'); } }));
    expect(full.update({ played: true }).played).toBe(true);
  });

  it('wipes everything on reset', () => {
    const backend = memory();
    const store = createStore(() => backend);
    store.recordRound('fr', 1, { score: 7, seconds: 20 });
    expect(store.reset()).toEqual(EMPTY);
    expect(backend.data.size).toBe(0);
    expect(createStore(() => backend).get()).toEqual(EMPTY);
  });
});

describe('the best run', () => {
  it('is the higher score, then the faster time', () => {
    expect(isBetter({ score: 5, seconds: 90 }, undefined)).toBe(true);
    expect(isBetter({ score: 6, seconds: 90 }, { score: 5, seconds: 10 })).toBe(true);
    expect(isBetter({ score: 5, seconds: 10 }, { score: 6, seconds: 90 })).toBe(false);
    expect(isBetter({ score: 6, seconds: 40 }, { score: 6, seconds: 41 })).toBe(true);
    expect(isBetter({ score: 6, seconds: 41 }, { score: 6, seconds: 41 })).toBe(false);
    // A score kept from before the stopwatch gives way to the same score with a time.
    expect(isBetter({ score: 6, seconds: 300 }, { score: 6, seconds: null })).toBe(true);
    expect(isBetter({ score: 6, seconds: null }, { score: 6, seconds: null })).toBe(false);
  });

  it('is kept per language learned and level, and says when it was beaten', () => {
    const store = createStore(() => memory());
    expect(store.recordRound('fr', 1, { score: 5, seconds: 50 }).improved).toBe(true);
    expect(store.recordRound('fr', 1, { score: 4, seconds: 20 }).improved).toBe(false);
    expect(store.recordRound('fr', 1, { score: 5, seconds: 44 }).improved).toBe(true);
    expect(store.recordRound('de', 1, { score: 2, seconds: 70 }).improved).toBe(true);
    expect(bestOf(store.get(), 'fr', 1)).toEqual({ score: 5, seconds: 44 });
    expect(bestOf(store.get(), 'de', 1)).toEqual({ score: 2, seconds: 70 });
    expect(bestOf(store.get(), 'fr', 2)).toBeUndefined();
  });

  it('keeps the barks run with the most pairs, and its languages', () => {
    const store = createStore(() => memory());
    expect(store.recordBarks({ pairs: 0, langs: ['fr'] }).improved).toBe(true);
    expect(store.recordBarks({ pairs: 18, langs: ['fr', 'de'] }).improved).toBe(true);
    expect(store.recordBarks({ pairs: 18, langs: ['fr'] }).improved).toBe(false);
    expect(store.get().barks).toEqual({ pairs: 18, langs: ['fr', 'de'] });
  });
});

describe('progress', () => {
  const store = createStore(() => memory());
  store.recordRound('fr', 1, { score: 3, seconds: 80 });
  store.recordRound('fr', 2, { score: 7, seconds: 30 });
  store.recordRound('de', 3, { score: 7, seconds: 30 });
  store.recordRound('en', 1, { score: 7, seconds: 30 });
  const saved = store.get();

  it('counts a language as spoken once its first level is finished, whatever the score', () => {
    expect(spoken(saved)).toEqual(['en', 'fr']);
    expect(started(saved)).toEqual(['en', 'fr', 'de']);
    expect(cleared(saved, 'fr')).toBe(2);
    expect(cleared(saved, 'it')).toBe(0);
  });

  it('mixes every spoken language into barks, except the one on the left', () => {
    expect(barkLangs(saved, 'en')).toEqual(['fr']);
    expect(barkLangs(saved, 'de')).toEqual(['en', 'fr']);
    expect(barkLangs(EMPTY, 'en')).toEqual([]);
  });

  it('opens a level when the one before is finished, and barks with the first language spoken', () => {
    expect(isOpen(EMPTY, 'en', 'fr', 1)).toBe(true);
    expect(isOpen(EMPTY, 'en', 'fr', 2)).toBe(false);
    expect(isOpen(EMPTY, 'en', 'fr', 'barks')).toBe(false);
    expect(isOpen(saved, 'en', 'fr', 2)).toBe(true);
    expect(isOpen(saved, 'en', 'fr', 3)).toBe(true);
    expect(isOpen(saved, 'en', 'fr', 4)).toBe(false);
    expect(isOpen(saved, 'en', 'fr', 'fetch')).toBe(false);
    // A level reached through a duel link stays open.
    expect(isOpen(saved, 'en', 'de', 3)).toBe(true);
    expect(isOpen(saved, 'en', 'de', 2)).toBe(false);
    expect(isOpen(saved, 'en', 'it', 'barks')).toBe(true);
    // Speaking only your own language opens nothing to mix.
    expect(isOpen(saved, 'fr', 'it', 'barks')).toBe(true);
    const own = createStore(() => memory());
    own.recordRound('fr', 1, { score: 7, seconds: 9 });
    expect(isOpen(own.get(), 'fr', 'en', 'barks')).toBe(false);
  });

  it('knows what comes before each level, and where to pick up', () => {
    expect(gateOf(1)).toBeNull();
    expect(gateOf(2)).toBe(1);
    expect(gateOf('fetch')).toBe(4);
    expect(gateOf('barks')).toBe(1);
    expect(nextUp(EMPTY, 'fr')).toBe(1);
    expect(nextUp(saved, 'fr')).toBe(3);
    expect(nextUp(saved, 'de')).toBe(1);
    const all = createStore(() => memory());
    for (const deck of [1, 2, 3, 4, 'fetch'] as const) all.recordRound('fr', deck, { score: 1, seconds: 5 });
    expect(nextUp(all.get(), 'fr')).toBe('barks');
  });
});

it('cleans a pup name', () => {
  expect(cleanName('  Rex\n\t the   good boy who barks')).toBe('Rex the good');
  expect(cleanName('🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶')).toBe('🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶🐶');
});
