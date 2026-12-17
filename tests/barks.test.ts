import { describe, expect, it } from 'vitest';
import { PHRASES, ROW_META } from '../src/data/vocab.ts';
import { seeded, type Rng } from '../src/game/rng.ts';
import { IDLE, clock, read, start, stop, toSeconds } from '../src/game/stopwatch.ts';
import {
  RULES, createBarks, gainAt, levelOf, pause, poolAt, remaining, resume, tap, tick,
  type BarksState,
} from '../src/game/barks.ts';
import { LANGS, type Lang } from '../src/i18n/lang.ts';

const cards = (state: BarksState, side: 'left' | 'right') => state[side].flatMap((card, slot) => (card ? [{ ...card, slot }] : []));

/** What must hold on every board: each word once, each with its match, nothing ambiguous. */
function expectSound(state: BarksState) {
  const left = cards(state, 'left');
  const right = cards(state, 'right');
  expect(left.length).toBe(right.length);
  expect(left.map((c) => c.rowId).sort()).toEqual(right.map((c) => c.rowId).sort());
  expect(new Set(left.map((c) => c.rowId)).size).toBe(left.length);
  expect(new Set(left.map((c) => c.text)).size).toBe(left.length);
  expect(new Set(right.map((c) => c.text)).size).toBe(right.length);
  for (const card of left) expect(card).toMatchObject({ lang: state.known, text: PHRASES[state.known][card.rowId] });
  for (const card of right) {
    expect(state.langs).toContain(card.lang);
    expect(card.text).toBe(PHRASES[card.lang][card.rowId]);
  }
}

/** Finds a pair on the board, or two cards that do not go together. */
function pick(state: BarksState, right: boolean) {
  const left = cards(state, 'left')[0]!;
  const other = cards(state, 'right').find((card) => (card.rowId === left.rowId) === right)!;
  return { left: left.slot, right: other.slot };
}
function match(state: BarksState, now: number, rng: Rng, right = true): BarksState {
  const pair = pick(state, right);
  return tap(tap(state, { side: 'left', slot: pair.left }, now, rng), { side: 'right', slot: pair.right }, now, rng);
}

describe('the board', () => {
  it('deals five pairs, the known language on the left and the mix on the right', () => {
    const state = createBarks('en', ['fr', 'de', 'ja'], seeded(1));
    expect(cards(state, 'left')).toHaveLength(RULES.rows);
    expect(state.status).toBe('ready');
    expectSound(state);
    // Level 1 vocabulary only, to start slow.
    const first = ROW_META.filter((row) => row.round === 1).map((row) => row.id);
    expect(cards(state, 'left').every((card) => first.includes(card.rowId))).toBe(true);
  });

  it('never mixes in the known language, and needs another one', () => {
    expect(createBarks('fr', ['fr', 'de', 'de'], seeded(1)).langs).toEqual(['de']);
    expect(() => createBarks('fr', ['fr'], seeded(1))).toThrow();
  });

  it('lets the next rounds in as the levels go up', () => {
    expect(poolAt(0)).toHaveLength(6);
    expect(poolAt(1)).toHaveLength(12);
    expect(poolAt(3)).toHaveLength(24);
    expect(poolAt(30)).toHaveLength(24);
  });

  it.each([
    ['en', ['fr']], ['fr', ['en', 'de', 'it', 'es']], ['de', LANGS.filter((l) => l !== 'de')], ['ja', ['zh', 'ru', 'el']], ['nl', ['en', 'de']],
  ] as [Lang, Lang[]][])('stays sound through a long run: %s against %j', (known, langs) => {
    const rng = seeded(known.charCodeAt(0) + langs.length);
    let state = createBarks(known, langs, rng);
    const used = new Set<Lang>();
    for (let i = 0; i < 150; i += 1) {
      // Time stands still here: this run is about the cards.
      state = match(state, 1000, rng);
      expect(state.pairs).toBe(i + 1);
      expectSound(state);
      expect(cards(state, 'left').length).toBeGreaterThan(RULES.rows - RULES.refill);
      cards(state, 'right').forEach((card) => used.add(card.lang));
    }
    expect([...used].sort()).toEqual([...langs].sort());
  });
});

describe('taps', () => {
  const fresh = () => createBarks('en', ['fr', 'de'], seeded(4));

  it('starts the leash at the first tap, not before', () => {
    const state = fresh();
    expect(remaining(state, 60_000)).toBe(RULES.leash);
    expect(tick(state, 60_000)).toBe(state);
    const running = tap(state, { side: 'left', slot: 0 }, 60_000);
    expect(running.status).toBe('running');
    expect(remaining(running, 61_000)).toBe(RULES.leash - 1000);
  });

  it('moves the pick within a side, and drops it on a second tap', () => {
    let state = tap(fresh(), { side: 'left', slot: 0 }, 0);
    expect(state.picked).toEqual({ side: 'left', slot: 0 });
    state = tap(state, { side: 'left', slot: 2 }, 0);
    expect(state.picked).toEqual({ side: 'left', slot: 2 });
    state = tap(state, { side: 'left', slot: 2 }, 0);
    expect(state.picked).toBeNull();
    expect(state.pairs + state.misses).toBe(0);
  });

  it('works from either side', () => {
    const state = fresh();
    const pair = pick(state, true);
    const after = tap(tap(state, { side: 'right', slot: pair.right }, 0), { side: 'left', slot: pair.left }, 0);
    expect(after.pairs).toBe(1);
    expect(after.last).toMatchObject({ kind: 'match', left: pair.left, right: pair.right });
  });

  it('gives time back for a pair, never more than a full leash, and deals two at a time', () => {
    let state = match(fresh(), 0, seeded(1));
    expect(remaining(state, 0)).toBe(RULES.leash);
    expect(cards(state, 'left')).toHaveLength(RULES.rows - 1);
    state = match(state, 6000, seeded(1));
    expect(remaining(state, 6000)).toBe(RULES.leash - 6000 + RULES.gain);
    expect(RULES.gain).toBeLessThan(6000);
    expect(cards(state, 'left')).toHaveLength(RULES.rows);
  });

  it('takes two seconds for a wrong pair and keeps the cards', () => {
    const state = match(fresh(), 0, seeded(1), false);
    expect(state.misses).toBe(1);
    expect(state.pairs).toBe(0);
    expect(state.picked).toBeNull();
    expect(state.last?.kind).toBe('miss');
    expect(remaining(state, 0)).toBe(RULES.leash - RULES.miss);
    expect(cards(state, 'left')).toHaveLength(RULES.rows);
  });

  it('ends when the leash runs out, by the clock or by a miss, and then ignores taps', () => {
    const running = tap(fresh(), { side: 'left', slot: 0 }, 0);
    const over = tick(running, RULES.leash + 1);
    expect(over.status).toBe('over');
    expect(tap(over, { side: 'right', slot: 0 }, RULES.leash + 2)).toBe(over);
    const late = tap(running, { side: 'right', slot: 0 }, RULES.leash + 5);
    expect(late.status).toBe('over');
    expect(late.pairs).toBe(0);
    const missed = match(tap(tap(fresh(), { side: 'left', slot: 0 }, 0), { side: 'left', slot: 0 }, 0), RULES.leash - 1500, seeded(1), false);
    expect(missed.status).toBe('over');
  });

  it('holds the leash while the page is hidden', () => {
    const running = tap(fresh(), { side: 'left', slot: 0 }, 0);
    const paused = pause(running, 4000);
    expect(paused.picked).toBeNull();
    expect(remaining(paused, 90_000)).toBe(RULES.leash - 4000);
    expect(tap(paused, { side: 'left', slot: 1 }, 90_000)).toBe(paused);
    const back = resume(paused, 90_000);
    expect(remaining(back, 91_000)).toBe(RULES.leash - 5000);
    expect(pause(fresh(), 10)).toMatchObject({ status: 'ready' });
  });

  it('gives less time back at every level, down to a floor', () => {
    expect(levelOf(0)).toBe(0);
    expect(levelOf(RULES.perLevel)).toBe(1);
    const gains = Array.from({ length: 14 }, (_, level) => gainAt(level));
    expect(gains[0]).toBe(RULES.gain);
    gains.slice(1).forEach((gain, i) => expect(gain).toBeLessThanOrEqual(gains[i]!));
    expect(gains.at(-1)).toBe(RULES.gainMin);
  });
});

describe('simulated players', () => {
  /** Plays until the leash runs out: `think` seconds per pair, give or take, and `slip` wrong pairs. */
  function play(think: number, slip: number, seed: number) {
    const rng = seeded(seed);
    let state = createBarks('en', ['fr', 'de', 'es'], rng);
    let now = 0;
    for (let turn = 0; turn < 5000 && state.status !== 'over'; turn += 1) {
      now += think * 1000 * (0.7 + rng() * 0.6);
      state = tick(state, now);
      if (state.status === 'over') break;
      state = match(state, now, rng, rng() >= slip);
    }
    return { state, seconds: now / 1000 };
  }
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

  it('a slow first game lasts most of a minute and ends around a dozen pairs', () => {
    const games = SEEDS.map((seed) => play(3, 0.15, seed));
    expect(games.every((game) => game.state.status === 'over')).toBe(true);
    expect(average(games.map((game) => game.state.pairs))).toBeGreaterThan(9);
    expect(average(games.map((game) => game.state.pairs))).toBeLessThan(18);
    expect(average(games.map((game) => game.seconds))).toBeGreaterThan(35);
    expect(average(games.map((game) => game.seconds))).toBeLessThan(60);
  });

  it('an ordinary first game passes twenty pairs in about a minute', () => {
    const games = SEEDS.map((seed) => play(2.3, 0.1, seed));
    expect(average(games.map((game) => game.state.pairs))).toBeGreaterThan(20);
    expect(average(games.map((game) => game.state.pairs))).toBeLessThan(34);
    expect(average(games.map((game) => game.seconds))).toBeLessThan(85);
  });

  it('a player at ease passes forty pairs, and still gets caught', () => {
    const games = SEEDS.map((seed) => play(1.7, 0.05, seed));
    expect(games.every((game) => game.state.status === 'over')).toBe(true);
    expect(average(games.map((game) => game.state.pairs))).toBeGreaterThan(40);
    expect(average(games.map((game) => game.state.pairs))).toBeLessThan(70);
  });

  it('even a very fast one is caught in the end', () => {
    const game = play(0.9, 0, 7);
    expect(game.state.status).toBe('over');
    expect(game.state.pairs).toBeGreaterThan(60);
  });
});

describe('the stopwatch', () => {
  it('counts only while it runs', () => {
    let watch = start(IDLE, 1000);
    expect(read(watch, 3500)).toBe(2500);
    expect(start(watch, 2000)).toBe(watch);
    watch = stop(watch, 4000);
    expect(read(watch, 60_000)).toBe(3000);
    expect(stop(watch, 70_000)).toBe(watch);
    watch = stop(start(watch, 100_000), 101_200);
    expect(read(watch, 0)).toBe(4200);
  });

  it('rounds to whole seconds, at least one, under an hour', () => {
    expect(toSeconds(0)).toBe(1);
    expect(toSeconds(47_600)).toBe(48);
    expect(toSeconds(9_999_999)).toBe(3599);
  });

  it('writes minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(48)).toBe('0:48');
    expect(clock(125)).toBe('2:05');
  });
});
