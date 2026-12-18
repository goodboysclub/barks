import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.tsx';
import { PRAISE, STREAK_PRAISE } from '../src/data/praise.ts';
import { ROWS, rowById, tilesOf, type RowId } from '../src/data/vocab.ts';
import { seeded } from '../src/game/rng.ts';
import { STORAGE_KEY, createStore, type Saved } from '../src/game/storage.ts';
import { HTML_LANG, LANGS, typo, type Lang } from '../src/i18n/lang.ts';
import { STRINGS } from '../src/i18n/strings.ts';
import { GAME_NAME } from '../src/links.ts';
import type { Challenge } from '../src/share/challenge.ts';

let skew = 0;
beforeEach(() => {
  localStorage.clear();
  window.scrollTo = () => undefined;
  const real = performance.now.bind(performance);
  vi.spyOn(performance, 'now').mockImplementation(() => real() + skew);
});
afterEach(cleanup);

const done = (score = 7) => ({ score, seconds: 30 });

function start({ languages = ['en'], challenge = null as Challenge | null, seed = 1, saved = null as Partial<Saved> | null, speaks = true } = {}) {
  if (saved) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  const store = createStore(() => localStorage);
  const sfx = { setEnabled: vi.fn(), click: vi.fn(), clink: vi.fn(), error: vi.fn(), finish: vi.fn(), yip: vi.fn() };
  const voice = { setEnabled: vi.fn(), unlock: vi.fn(), warm: vi.fn(), speak: vi.fn(() => Promise.resolve(speaks)), stop: vi.fn() };
  const session = { adult: false, busy: false };
  render(<App store={store} sfx={sfx} voice={voice} session={session} languages={languages} challenge={challenge} rng={seeded(seed)} />);
  return { sfx, voice, store, session };
}

const en = STRINGS.en;
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const heading = () => screen.getByRole('heading', { level: 1 });
/** The barks challenge on the home screen, and what its card says. */
const card = () => document.querySelector<HTMLButtonElement>('.challenge')!;
const cardSays = () => card().querySelector('.challenge-text')!.textContent;
const said = () => document.querySelector('.say [role="status"]')!.textContent;
const enter = (known: Lang = 'en', sound = false) => fireEvent.click(button(sound ? STRINGS[known].enterSound : STRINGS[known].enterMuted));
const isHeard = () => document.querySelector('.cue')!.textContent!.endsWith(en.cueMeans) || document.querySelector('.cue')!.textContent!.endsWith(en.cueListen);

/** The vocabulary line the question on screen is about. */
function asked(known: Lang, target: Lang) {
  const t = STRINGS[known];
  const cue = document.querySelector('.cue')!.textContent!;
  const text = heading().textContent!;
  if (text === t.barkQuestion(target)) return { row: rowById('bark'), want: target };
  const heard = cue.endsWith(t.cueMeans) || cue.endsWith(t.cueListen);
  const row = ROWS.find((r) => typo(r[heard ? target : known], heard ? target : known) === text)!;
  return { row, want: heard ? known : target };
}

/** Answers the question on screen. */
function answer(known: Lang, target: Lang, right = true) {
  const t = STRINGS[known];
  // A heard line can always be asked for in writing, at no cost.
  if (document.querySelector('.prompt-heard')) fireEvent.click(button(t.cantListen));
  const { row, want } = asked(known, target);
  const keys = [...document.querySelectorAll<HTMLElement>('.key')];
  if (keys.length > 0) {
    const hit = keys.find((k) => (k.querySelector('[lang]')!.textContent === typo(row[want], want)) === right)!;
    fireEvent.click(hit.querySelector('input')!);
  } else {
    const words = tilesOf(target, row.id);
    for (const word of right ? words : [...words].reverse()) {
      const tile = [...document.querySelectorAll<HTMLElement>('.bank .tile[aria-pressed="false"]')].find((b) => b.textContent === typo(word, target))!;
      fireEvent.click(tile);
    }
  }
  fireEvent.click(button(t.check));
  return row;
}
function next(known: Lang = 'en') {
  skew += 400;
  fireEvent.click(button(STRINGS[known].next));
}
function playRound(known: Lang, target: Lang, misses: number[] = [], think = 0) {
  for (let i = 0; i < 7; i += 1) {
    skew += think;
    answer(known, target, !misses.includes(i));
    next(known);
  }
  for (let i = 0; i < misses.length; i += 1) {
    answer(known, target);
    next(known);
  }
}

const column = (side: 'first' | 'last') => [...document.querySelectorAll<HTMLButtonElement>(`.barks-column:${side}-child button`)];
/** Taps a pair on the barks board: the first word on the left and its match. */
function matchPair(known: Lang) {
  const left = column('first')[0]!;
  const row = ROWS.find((r) => typo(r[known], known) === left.textContent)!;
  const right = column('last').find((b) => LANGS.some((l) => HTML_LANG[l] === b.lang && typo(row[l], l) === b.textContent))!;
  fireEvent.click(left);
  fireEvent.click(right);
}
/** Lets the leash run out and the board fade. */
async function runOut() {
  skew += 60_000;
  await act(() => new Promise((resolve) => setTimeout(resolve, 1300)));
}

describe('before the 18+ tap', () => {
  it.each([
    null,
    { langs: ['fr', 'de'], pairs: 31, name: 'REX' } as const,
  ])('shows no lesson line and makes no sound (%o)', (challenge) => {
    const { sfx, voice } = start({ challenge, saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'fr:4': done() } } });
    const html = document.documentElement.outerHTML;
    for (const row of ROWS) for (const lang of LANGS) expect(html, `${lang} ${row.id}`).not.toContain(typo(row[lang], lang));
    for (const lang of LANGS) for (const praise of [...PRAISE[lang], STREAK_PRAISE[lang]]) expect(html).not.toContain(praise.text);
    expect(screen.getByText(en.notice)).toBeTruthy();
    fireEvent.click(button(GAME_NAME));
    for (const audio of [sfx, voice]) expect(audio.setEnabled).not.toHaveBeenCalledWith(true);
    expect(voice.speak).not.toHaveBeenCalled();
    expect(voice.warm).not.toHaveBeenCalled();
    expect(voice.unlock).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: en.sound })).toBeNull();
  });

  it('offers to play with sound or muted, with sound as the main button whatever was taken last time', () => {
    const order = () => [...document.querySelectorAll('.action-bar button')].map((b) => `${b.className}:${b.textContent}`);
    start();
    expect(order()).toEqual([`primary:${en.enterSound}`, `secondary:${en.enterMuted}`]);
    cleanup();
    start({ saved: { sound: false } });
    expect(order()).toEqual([`primary:${en.enterSound}`, `secondary:${en.enterMuted}`]);
  });

  it('asks again on every launch', () => {
    start();
    enter();
    expect(heading().textContent).toBe(en.barkQuestion('fr'));
    cleanup();
    start();
    expect(button(en.enterSound)).toBeTruthy();
    expect(screen.queryByText(en.barkQuestion('fr'))).toBeNull();
  });
});

describe('entering', () => {
  it('with sound: switches both on, wakes the voice and fetches the language', () => {
    const { sfx, voice, store } = start();
    enter('en', true);
    expect(sfx.setEnabled).toHaveBeenLastCalledWith(true);
    expect(voice.setEnabled).toHaveBeenLastCalledWith(true);
    expect(voice.unlock).toHaveBeenCalledTimes(1);
    expect(voice.warm).toHaveBeenCalledWith('fr');
    expect(store.get()).toMatchObject({ sound: true, played: true, known: 'en', target: 'fr' });
  });

  it('muted: keeps both off, and remembers', () => {
    const { sfx, voice, store } = start();
    enter();
    expect(sfx.setEnabled).toHaveBeenLastCalledWith(false);
    expect(voice.setEnabled).toHaveBeenLastCalledWith(false);
    expect(store.get().sound).toBe(false);
    fireEvent.click(button(en.sound));
    expect(sfx.setEnabled).toHaveBeenLastCalledWith(true);
    expect(voice.setEnabled).toHaveBeenLastCalledWith(true);
    expect(store.get().sound).toBe(true);
  });
});

describe('the first minute', () => {
  it('asks for the bark, rewards it, and moves on', () => {
    const { sfx } = start();
    enter();
    expect(heading().textContent).toBe('How do you bark in French?');
    expect(document.querySelector('.meta')!.textContent).toBe('level 1 · first words0:00');
    const options = [...document.querySelectorAll('.key [lang]')];
    expect(options).toHaveLength(3);
    expect(options.map((o) => o.textContent)).toEqual(expect.arrayContaining(['Woof!', typo('Ouaf !', 'fr')]));
    expect(button(en.check).disabled).toBe(true);
    answer('en', 'fr');
    expect(said()).toBe(`${typo('Bon chien !', 'fr')}good boy`);
    expect(document.querySelector<HTMLElement>('.praise strong')!.lang).toBe('fr');
    expect(sfx.clink).toHaveBeenCalledWith(0);
    expect(sfx.yip).toHaveBeenCalledWith(1);
    next();
    expect(heading().textContent).toBe('Yes, Sir!');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
  });

  it.each([
    ['en', 'fr'], ['fr', 'de'], ['de', 'el'], ['es', 'ru'], ['it', 'zh'], ['pt', 'ja'], ['ja', 'pl'], ['zh', 'nl'], ['ru', 'en'], ['el', 'it'], ['nl', 'pt'], ['pl', 'es'],
  ] as [Lang, Lang][])('plays a whole first level from %s to %s', (known, target) => {
    const { store } = start({ languages: [known], saved: { known, target } });
    enter(known);
    playRound(known, target);
    const t = STRINGS[known];
    // The level's result is one line: the score and the time.
    expect(heading().textContent).toContain('7/7');
    expect(document.documentElement.lang).toBe(HTML_LANG[known]);
    expect(store.get().best[`${target}:1`]).toMatchObject({ score: 7 });
    expect(screen.getByText(t.newBest)).toBeTruthy();
  });
});

describe('a round', () => {
  it('survives double taps on check and next', () => {
    start();
    enter();
    answer('en', 'fr');
    fireEvent.click(button(en.next));
    expect(heading().textContent).toBe('How do you bark in French?');
    next();
    expect(heading().textContent).toBe('Yes, Sir!');
    fireEvent.click(button(en.check));
    expect(heading().textContent).toBe('Yes, Sir!');
  });

  it('reveals a hint for a moment, and counts it as assisted', () => {
    const { store } = start();
    enter();
    fireEvent.click(button(en.hint));
    expect(said()).toBe(`${en.hintGiven}${typo('Ouaf !', 'fr')}`);
    playRound('en', 'fr');
    answer('en', 'fr');
    next();
    expect(store.get().best['fr:1']).toMatchObject({ score: 6 });
  });

  it('is playable with the keyboard alone', () => {
    start();
    enter();
    const pick = () => {
      const { row, want } = asked('en', 'fr');
      const keys = [...document.querySelectorAll('.key [lang]')];
      if (keys.length > 0) {
        fireEvent.keyDown(window, { key: String(keys.findIndex((k) => k.textContent === typo(row[want], want)) + 1) });
      } else {
        for (const word of tilesOf('fr', row.id)) {
          const bank = [...document.querySelectorAll('.bank .tile')];
          fireEvent.keyDown(window, { key: String(bank.findIndex((b) => b.textContent === typo(word, 'fr') && b.getAttribute('aria-pressed') === 'false') + 1) });
        }
      }
    };
    for (let i = 0; i < 7; i += 1) {
      pick();
      fireEvent.keyDown(window, { key: 'Enter' });
      skew += 400;
      fireEvent.keyDown(window, { key: 'Enter' });
    }
    expect(heading().textContent).toMatch(/^7\/7 in \d:\d\d$/);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(button(en.start(2))).toBeTruthy();
  });

  it('scores first tries only, keeps the best run, and says so', () => {
    const { store } = start();
    enter();
    playRound('en', 'fr', [1, 4]);
    expect(heading().textContent).toMatch(/^5\/7 in \d:\d\d$/);
    expect(screen.getByText(en.newBest)).toBeTruthy();
    expect(store.get().best['fr:1']).toMatchObject({ score: 5 });
    fireEvent.click(button(en.again));
    playRound('en', 'fr', [0, 1, 2]);
    // Not a record: the result says nothing more.
    expect(document.querySelector('.reward .badge')).toBeNull();
    expect(screen.queryByText(en.newBest)).toBeNull();
    expect(store.get().best['fr:1']).toMatchObject({ score: 5 });
    fireEvent.click(button(en.again));
    playRound('en', 'fr');
    expect(screen.getByText(en.newBest)).toBeTruthy();
    expect(store.get().best['fr:1']).toMatchObject({ score: 7 });
  });

  it('times the answers only: not the feedback, not the reviews', () => {
    const { store } = start();
    enter();
    for (let i = 0; i < 7; i += 1) {
      skew += 2000;
      answer('en', 'fr', i !== 2);
      skew += 9000;
      next();
    }
    skew += 30_000;
    answer('en', 'fr');
    next();
    expect(store.get().best['fr:1']).toEqual({ score: 6, seconds: 14 });
    expect(heading().textContent).toBe('6/7 in 0:14');
    expect(document.querySelector('.tag-reward')!.getAttribute('aria-label')).toBe('Français, 6/7');
  });
});

describe('the voice', () => {
  it('says the line you tap, then praises, or says the right line', async () => {
    const { voice } = start();
    enter('en', true);
    const keys = () => [...document.querySelectorAll<HTMLElement>('.key')];
    fireEvent.click(keys().find((k) => k.textContent === 'Woof!')!.querySelector('input')!);
    expect(voice.speak).toHaveBeenLastCalledWith('en', 'bark', { slow: false });
    answer('en', 'fr');
    await waitFor(() => expect(voice.speak).toHaveBeenLastCalledWith('fr', 'p0', { slow: false }), { timeout: 2000 });
    fireEvent.click(button(en.listen));
    expect(voice.speak).toHaveBeenLastCalledWith('fr', 'bark', { slow: false });
    fireEvent.click(button(en.slower));
    expect(voice.speak).toHaveBeenLastCalledWith('fr', 'bark', { slow: true });
    next();
    const row = answer('en', 'fr', false);
    await waitFor(() => expect(voice.speak).toHaveBeenLastCalledWith('fr', row.id, { slow: false }), { timeout: 2000 });
    expect(said()).toBe(`${en.wrong}${typo(row.fr, 'fr')}`);
  });

  it('asks one question by ear: the line is heard, not shown, until it is answered or asked for', async () => {
    const { voice, store } = start();
    enter('en', true);
    while (!document.querySelector('.prompt-heard')) {
      answer('en', 'fr');
      next();
    }
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('3');
    const [lang, id] = voice.speak.mock.lastCall as unknown as [Lang, RowId];
    expect(lang).toBe('fr');
    const line = typo(rowById(id).fr, 'fr');
    expect(document.body.textContent).not.toContain(line);
    expect(document.querySelector('.cue')!.textContent).toBe(en.cueListen);
    expect([...document.querySelectorAll('.key [lang]')].every((o) => (o as HTMLElement).lang === 'en')).toBe(true);
    fireEvent.click(button(en.slower));
    expect(voice.speak).toHaveBeenLastCalledWith('fr', id, { slow: true });
    fireEvent.click(button(en.cantListen));
    expect(heading().textContent).toBe(line);
    expect(heading().lang).toBe('fr');
    expect(document.querySelector('.cue')!.textContent).toBe(en.cueMeans);
    expect(screen.queryByRole('button', { name: en.cantListen })).toBeNull();
    answer('en', 'fr');
    expect(document.querySelector('.praise')).toBeTruthy();
    next();
    for (let i = 4; i < 7; i += 1) {
      answer('en', 'fr');
      next();
    }
    // Asking for the text costs nothing.
    expect(store.get().best['fr:1']).toMatchObject({ score: 7 });
  });

  it('shows the line when nothing can be played', async () => {
    start({ speaks: false });
    enter('en', true);
    for (let i = 0; i < 3; i += 1) {
      answer('en', 'fr');
      next();
    }
    await waitFor(() => expect(document.querySelector('.prompt-heard')).toBeNull());
    expect(isHeard()).toBe(true);
    expect(heading().lang).toBe('fr');
    expect(ROWS.map((r) => typo(r.fr, 'fr'))).toContain(heading().textContent);
  });

  it('turns the heard question into a written one when muted, and stays silent', () => {
    const { voice } = start();
    enter();
    for (let i = 0; i < 3; i += 1) {
      answer('en', 'fr');
      next();
    }
    expect(document.querySelector('.prompt-heard')).toBeNull();
    expect(document.querySelector('.cue')!.textContent).toBe(en.cueMeans);
    expect(heading().lang).toBe('fr');
    expect(screen.queryByRole('button', { name: en.listen })).toBeNull();
    answer('en', 'fr', false);
    expect(said()).toContain(en.means);
    expect(screen.queryByRole('button', { name: en.listen })).toBeNull();
    expect(voice.setEnabled).not.toHaveBeenCalledWith(true);
  });
});

describe('levels', () => {
  it('opens the next one with a level-up, and the barks challenge after the first', () => {
    start();
    enter();
    playRound('en', 'fr');
    // A level leads on to the next one. The challenge is one tap away; a level has nothing to share.
    expect([...document.querySelectorAll('.choices button')].map((b) => b.textContent)).toEqual([en.nextLevel, `barks challenge · ${en.unlocked}`, en.again]);
    expect(screen.queryByRole('button', { name: en.showOff })).toBeNull();
    fireEvent.click(button(en.nextLevel));
    expect(heading().textContent).toBe('level 2 · at heel');
    expect(screen.getAllByText(en.unlocked).length).toBeGreaterThan(0);
    expect(screen.getByText(en.intro(2))).toBeTruthy();
    expect(document.querySelectorAll('.padlock.is-popping')).toHaveLength(1);
    expect(button(/barks/)).toBeTruthy();
    fireEvent.click(button(en.start(2)));
    expect(document.querySelector('.meta')!.textContent).toContain('level 2 · at heel');
    expect(heading().textContent).toBe('Heel!');
  });

  it('goes from the end of any level straight into the barks challenge', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done() } } });
    enter();
    playRound('en', 'fr');
    expect([...document.querySelectorAll('.choices button')].map((b) => b.textContent)).toEqual([en.nextLevel, 'barks challenge', en.again]);
    fireEvent.click(button('barks challenge'));
    expect(document.querySelector('.barks-board')).toBeTruthy();
    expect(heading().textContent).toBe('barks challenge');
  });

  it('leads with the barks challenge once a language has no level left', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: Object.fromEntries([1, 2, 3, 4].map((d) => [`fr:${d}`, done()])) } });
    enter();
    playRound('en', 'fr');
    expect([...document.querySelectorAll('.choices button')].map((b) => b.textContent)).toEqual(['barks challenge', en.nowIn('de'), en.again]);
    fireEvent.click(button('barks challenge'));
    expect(document.querySelector('.barks-board')).toBeTruthy();
  });

  it('keeps later levels padlocked until the one before is finished', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(4) } } });
    const path = screen.getByRole('group', { name: en.path });
    const stops = within(path).getAllByRole('radio') as HTMLInputElement[];
    // The five levels. The challenge is no level: it has its own card.
    expect(stops).toHaveLength(5);
    expect(stops.map((s) => s.checked)).toEqual([false, true, false, false, false]);
    expect(path.querySelectorAll('.padlock')).toHaveLength(3);
    expect(stops[0]!.parentElement!.textContent).toContain('best: 4/7 · 0:30');
    enter();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(within(screen.getByRole('group', { name: en.path })).getAllByRole('radio')[3]!);
    expect(button(en.locked(3)).disabled).toBe(true);
    expect(card().getAttribute('aria-disabled')).toBe('false');
  });

  it('keeps progress per language learned, and shows it in the grid of languages', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'fr:2': done(), 'de:1': done() } } });
    fireEvent.click(button(new RegExp(en.teachMe)));
    const flag = (name: string) => within(screen.getByRole('dialog')).getByRole('button', { name: new RegExp(name) });
    expect(flag('Français').textContent).toBe(`Français2/5${en.progressOf(2, 5)}`);
    expect(flag('Français').getAttribute('aria-pressed')).toBe('true');
    expect(flag('Deutsch').textContent).toBe(`Deutsch1/5${en.progressOf(1, 5)}`);
    expect(flag('Italiano').textContent).toBe('Italiano');
    // The way to wipe what is kept waits for the tap.
    expect(screen.queryByText(en.reset)).toBeNull();
    fireEvent.click(flag('Deutsch'));
    expect(button(en.enterSound)).toBeTruthy();
    const stops = within(screen.getByRole('group', { name: en.path })).getAllByRole('radio') as HTMLInputElement[];
    expect(stops.map((s) => s.checked)).toEqual([false, true, false, false, false]);
    expect(stops[2]!.parentElement!.textContent).toContain(en.locked(2));
  });

  it('moves on to the next language once the leash is done', async () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: Object.fromEntries([1, 2, 3, 4, 'fetch'].map((d) => [`fr:${d}`, done()])) } });
    expect(button(en.enterSound)).toBeTruthy();
    enter();
    expect(document.querySelector('.barks-board')).toBeTruthy();
    matchPair('en');
    await runOut();
    fireEvent.click(button(en.nowIn('de')));
    expect(heading().textContent).toBe('level 1 · first words');
    expect(document.querySelector('.levelup-lang')!.textContent).toBe('Deutsch');
    fireEvent.click(button(en.start(1)));
    expect(heading().textContent).toBe(en.barkQuestion('de'));
  });
});

describe('barks', () => {
  const spoken = { played: true, known: 'en' as const, target: 'fr' as const, sound: true, best: { 'fr:1': done() } };

  it('matches pairs against the leash, without a word from the voice, and makes the score the one to share', async () => {
    const { voice, store, sfx } = start({ saved: spoken });
    fireEvent.click(card());
    enter('en', true);
    expect(heading().textContent).toBe('barks challenge');
    expect(screen.getByText(en.z.how)).toBeTruthy();
    expect(column('first')).toHaveLength(5);
    expect(column('last').every((b) => b.lang === 'fr')).toBe(true);
    expect(document.querySelector('.barks-card .flag')).toBeNull();
    for (let i = 0; i < 3; i += 1) matchPair('en');
    expect(document.querySelector('.barks-pairs strong')!.textContent).toBe('3');
    expect(sfx.clink).toHaveBeenLastCalledWith(2);
    // A wrong pair costs time, never a reproach.
    const left = column('first')[0]!;
    const wrong = column('last').find((b) => b.textContent !== typo(ROWS.find((r) => r.en === left.textContent)!.fr, 'fr'))!;
    fireEvent.click(left);
    fireEvent.click(wrong);
    expect(sfx.error).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.barks-pairs strong')!.textContent).toBe('3');
    await runOut();
    expect(heading().textContent).toBe('3 pairs. good boy.');
    expect(document.body.textContent).not.toMatch(/leash/i);
    expect(document.querySelector('.choices .primary')!.textContent).toBe(en.showOff);
    expect(screen.getByText(en.newBest)).toBeTruthy();
    expect(store.get().barks).toEqual({ pairs: 3, langs: ['fr'] });
    expect(voice.speak).not.toHaveBeenCalled();
    expect(voice.warm).not.toHaveBeenCalled();
    expect(document.querySelector('.outside a:not(.brand)')!.getAttribute('href')).toContain('utm_content=barks');
    // The count is said once, and the way on leads back to the level still to earn.
    expect(document.querySelector('.score-line strong')).toBeNull();
    fireEvent.click(button(en.nextLevel));
    expect(heading().textContent).toBe('level 2 · at heel');
  });

  it('mixes every language whose first level is done, each word under its flag', () => {
    start({ saved: { ...spoken, best: { 'fr:1': done(), 'de:1': done(2), 'ja:1': done(), 'it:2': done(), 'en:1': done() } } });
    fireEvent.click(card());
    enter();
    const seen = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      column('last').forEach((b) => seen.add(b.lang));
      expect(column('last').every((b) => b.querySelector('.flag'))).toBe(true);
      matchPair('en');
    }
    expect([...seen].sort()).toEqual(['de', 'fr', 'ja']);
    expect(document.querySelector('.barks-pairs strong')!.textContent).toBe('40');
    expect(screen.getByText(en.z.faster)).toBeTruthy();
  });

  it('can be played from the keyboard and left with Escape', () => {
    start({ saved: spoken });
    fireEvent.click(card());
    enter();
    const row = ROWS.find((r) => r.en === column('first')[0]!.textContent)!;
    const at = column('last').findIndex((b) => b.textContent === typo(row.fr, 'fr'));
    fireEvent.keyDown(window, { key: '1' });
    expect(column('first')[0]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(window, { key: String((at + 6) % 10) });
    expect(document.querySelector('.barks-pairs strong')!.textContent).toBe('1');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(button(en.start(2))).toBeTruthy();
  });

  it('opens straight from a duel link, names who to beat, and gives a verdict', async () => {
    // A newcomer has no language of his own yet: he plays on the sender's.
    const { store } = start({ challenge: { langs: ['en', 'de', 'el'], pairs: 2, name: 'Rex' } });
    expect(screen.getByText('REX got 2 pairs. your turn.')).toBeTruthy();
    // The card shows the languages this run will mix.
    expect(document.querySelectorAll('.challenge-flags .flag')).toHaveLength(2);
    enter();
    expect(screen.getByText(en.z.challenge('Rex', 2))).toBeTruthy();
    expect(new Set(column('last').map((b) => b.lang)).has('en')).toBe(false);
    for (let i = 0; i < 3; i += 1) matchPair('en');
    await runOut();
    // Two short lines: the verdict, and the score that was to beat.
    expect(heading().textContent).toBe('you won!');
    expect(screen.getByText('REX: 2')).toBeTruthy();
    expect(store.get().barks).toEqual({ pairs: 3, langs: ['de', 'el'] });
    expect(document.querySelector('.tag-reward')!.getAttribute('aria-label')).toBe('barks challenge, 3, WINNER, Deutsch, Ελληνικά');
  });

  it('plays a duel on the player’s own languages, all of them, once he has some', async () => {
    const { store } = start({
      challenge: { langs: ['ja'], pairs: 2, name: '' },
      saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'de:1': done(), 'el:1': done() } },
    });
    // No name in the link: only the score to beat, never "someone".
    expect(screen.getByText('2 pairs to beat. your turn.')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/someone/i);
    enter();
    const mixed = new Set(column('last').map((b) => b.lang));
    expect(mixed.has('ja')).toBe(false);
    expect([...mixed].every((lang) => ['fr', 'de', 'el'].includes(lang))).toBe(true);
    matchPair('en');
    await runOut();
    expect(store.get().barks).toEqual({ pairs: 1, langs: ['fr', 'de', 'el'] });
  });

  it('gives a verdict to the one who fell behind, and offers the rematch', async () => {
    start({ challenge: { langs: ['fr'], pairs: 40, name: '' } });
    enter();
    matchPair('en');
    await runOut();
    // Behind: no verdict, no stamp. His own score, the one to beat, and the rematch first.
    expect(heading().textContent).toBe('1 pair. good boy.');
    expect(screen.getByText('to beat: 40')).toBeTruthy();
    expect(document.querySelector('.tag-reward')!.getAttribute('aria-label')).toBe('barks challenge, 1, Français');
    expect([...document.querySelectorAll('.choices button')].map((b) => b.textContent).slice(0, 2)).toEqual([en.again, en.showOff]);
  });
});

describe('home', () => {
  /** The course block: two languages, the name of the level picked, the five levels. */
  const course = () => document.querySelector('.course')!;
  const named = () => course().querySelector('.now')!.textContent;
  const levels = () => within(screen.getByRole('group', { name: en.path })).getAllByRole('radio') as HTMLInputElement[];
  const order = () => [...document.querySelector('.plays')!.children].map((block) => block.classList[0]);

  it('shows a first visit what it is about to play: level 1, lit, with the four others and the challenge padlocked', () => {
    start();
    expect(named()).toBe('first words');
    expect(course().classList.contains('is-live')).toBe(true);
    expect(levels().map((level) => level.checked)).toEqual([true, false, false, false, false]);
    expect(course().querySelectorAll('.padlock')).toHaveLength(4);
    expect(card().querySelector('.padlock')).toBeTruthy();
    expect(order()).toEqual(['course', 'challenge']);
  });

  it('lights one block at a time: the level picked, or the challenge', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done() } } });
    expect(named()).toBe('at heel');
    // A padlocked level says what opens it. A level that is open needs no words: its tag carries the rest.
    fireEvent.click(levels()[3]!);
    expect(named()).toBe(`after dark${en.locked(3)}`);
    fireEvent.click(levels()[0]!);
    expect(named()).toBe('first words');
    expect(card().classList.contains('is-picked')).toBe(false);
    // The challenge picked: its card is lit, and the course steps back to the level still to earn.
    fireEvent.click(card());
    expect(card().classList.contains('is-picked')).toBe(true);
    expect(course().classList.contains('is-live')).toBe(false);
    expect(named()).toBe('at heel');
    expect(levels().some((level) => level.checked)).toBe(false);
    fireEvent.click(levels()[1]!);
    expect(course().classList.contains('is-live')).toBe(true);
    expect(card().classList.contains('is-picked')).toBe(false);
  });

  it('never starts a padlocked level from the 18+ door: the next one to earn starts in its place', () => {
    const { store } = start();
    // A first visit sees the five levels, so it can pick one that is still shut.
    fireEvent.click(levels()[3]!);
    expect(named()).toBe(`after dark${en.locked(3)}`);
    enter();
    expect(document.querySelector('.meta')!.textContent).toBe(`${en.level(1)}0:00`);
    expect(asked('en', 'fr').row.round).toBe(1);
    expect(store.get().best).toEqual({});
  });

  it('starts the level picked from the 18+ door when it is open', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'fr:2': done() } } });
    fireEvent.click(levels()[0]!);
    enter();
    expect(document.querySelector('.meta')!.textContent).toBe(`${en.level(1)}0:00`);
  });

  it('starts the next level to earn, not the padlocked one, for a player who comes back', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'fr:2': done() } } });
    fireEvent.click(levels()[4]!);
    enter();
    expect(document.querySelector('.meta')!.textContent).toBe(`${en.level(3)}0:00`);
  });

  it('puts the challenge first for a launch that followed a duel link, whatever is picked then', () => {
    start({ challenge: { langs: ['fr'], pairs: 40, name: 'Rex' } });
    expect(order()).toEqual(['challenge', 'course']);
    expect(card().classList.contains('is-picked')).toBe(true);
    expect(cardSays()).toBe(`barks challenge, ${en.z.challenge('Rex', 40)}, Français`);
    fireEvent.click(levels()[0]!);
    expect(order()).toEqual(['challenge', 'course']);
    expect(course().classList.contains('is-live')).toBe(true);
  });

  it('keeps the course on the last level once the five are done and the challenge is what comes next', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: Object.fromEntries([1, 2, 3, 4, 'fetch'].map((d) => [`fr:${d}`, done()])) } });
    expect(card().classList.contains('is-picked')).toBe(true);
    expect(named()).toBe('fetch');
    expect(course().classList.contains('is-live')).toBe(false);
  });

  it('always shows the barks challenge, and says in one line why it is padlocked', () => {
    start();
    expect(card().getAttribute('aria-disabled')).toBe('true');
    expect(cardSays()).toBe('barks challenge, finish level 1 first');
    // Read aloud as one sentence: the name, then the reason.
    expect(button(/^barks challenge\s*,\s*finish level 1 first$/)).toBe(card());
    expect(card().querySelector('.padlock')).toBeTruthy();
    // Padlocked, a tap changes nothing: the first level is still what starts.
    fireEvent.click(card());
    expect(card().classList.contains('is-picked')).toBe(false);
    enter();
    expect(document.querySelector('.barks-board')).toBeNull();
    playRound('en', 'fr');
    fireEvent.click(button(en.exit));
    expect(card().getAttribute('aria-disabled')).toBe('false');
    // Open: what it is, and the flag of every language it mixes.
    expect(cardSays()).toBe(`barks challenge, ${en.z.playShare}, Français`);
    expect(card().querySelector('.padlock')).toBeNull();
  });

  it('starts the barks challenge in one tap from the home screen, and shows the best run on its card', async () => {
    start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done() }, barks: { pairs: 52, langs: ['fr'] } } });
    expect(cardSays()).toBe(`barks challenge, ${en.bestPairs(52)}, Français`);
    // Before the 18+ tap the card only picks the challenge: the tap is what starts it.
    fireEvent.click(card());
    expect(card().getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.barks-board')).toBeNull();
    // A second tap goes back to the level that was waiting, a third picks the challenge again.
    fireEvent.click(card());
    expect(card().getAttribute('aria-pressed')).toBe('false');
    expect((within(screen.getByRole('group', { name: en.path })).getAllByRole('radio')[1] as HTMLInputElement).checked).toBe(true);
    fireEvent.click(card());
    enter();
    expect(document.querySelector('.barks-board')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    // Once in, one tap on the card starts it.
    expect(card().hasAttribute('aria-pressed')).toBe(false);
    expect(screen.queryByText(en.notice)).toBeNull();
    fireEvent.click(card());
    expect(document.querySelector('.barks-board')).toBeTruthy();
  });

  it('follows the browser language and picks languages from a grid of flags', () => {
    start({ languages: ['de-AT', 'en'] });
    const de = STRINGS.de;
    expect(document.documentElement.lang).toBe('de');
    expect(screen.getByText(de.tagline)).toBeTruthy();
    expect(document.querySelector('select')).toBeNull();
    fireEvent.click(button(new RegExp(de.teachMe)));
    const grid = screen.getByRole('dialog', { name: de.teachMe });
    const cards = within(grid).getAllByRole('button').filter((b) => b.classList.contains('lang-card'));
    expect(cards.map((c) => c.textContent)).toEqual(['English', 'Français', 'Deutsch', 'Italiano', 'Español', 'Português', 'Nederlands', 'Polski', 'Ελληνικά', 'Русский', '中文', '日本語']);
    expect(cards.every((c) => c.querySelector('svg.flag'))).toBe(true);
    expect(cards[0]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(cards[11]!);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button(new RegExp(de.teachMe)).textContent).toContain('日本語');
    // Picking your own language on the other side swaps the two.
    fireEvent.click(button(new RegExp(de.teachMe)));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deutsch' }));
    expect(document.documentElement.lang).toBe('ja');
    expect(screen.getByText(STRINGS.ja.tagline)).toBeTruthy();
    fireEvent.click(button(STRINGS.ja.swap));
    expect(document.documentElement.lang).toBe('de');
  });

  it('shows the motto on a first visit only, and resets on a second tap without unmuting', () => {
    const { store, sfx } = start();
    expect(screen.getByText(en.tagline)).toBeTruthy();
    enter();
    playRound('en', 'fr');
    fireEvent.click(button(en.exit));
    expect(screen.queryByText(en.tagline)).toBeNull();
    fireEvent.click(button(en.reset));
    expect(store.get().best['fr:1']).toBeTruthy();
    fireEvent.click(button(en.resetSure));
    expect(screen.getByText(en.resetDone)).toBeTruthy();
    expect(store.get()).toMatchObject({ best: {}, played: false, sound: false, barks: null });
    expect(screen.getByText(en.tagline)).toBeTruthy();
    expect(sfx.setEnabled).not.toHaveBeenCalledWith(true);
  });

  it('wears the Good Boys Club label and tags every link out', () => {
    start();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('a')];
    expect(links.map((a) => a.href)).toEqual([
      'https://goodboys.club/?utm_source=barks&utm_medium=referral&utm_campaign=barks&utm_content=home',
      'https://kinkverse.org/?utm_source=barks&utm_medium=referral&utm_campaign=barks&utm_content=home',
      'https://goodboys.club/?utm_source=barks&utm_medium=referral&utm_campaign=barks&utm_content=home',
    ]);
    // The two quiet links, in this order, with these words in every language.
    expect(links.slice(1).map((a) => a.textContent)).toEqual(['Create Kinkverse profile', 'Good Boys Club boutique']);
    expect(links.every((a) => a.target === '_blank' && a.rel === 'noopener noreferrer')).toBe(true);
    expect(links[0]!.getAttribute('aria-label')).toBe('Good Boys Club boutique');
    expect(links[0]!.querySelector('img')!.getAttribute('src')).toContain('logo_inline');
    expect(button(GAME_NAME).textContent!.trim()).toBe('ACADEMY');
    expect(document.body.textContent).not.toMatch(/zoomies|barking lessons|club game|learn fast|stats/i);
    enter();
    playRound('en', 'fr');
    const after = [...document.querySelectorAll<HTMLAnchorElement>('a')];
    expect(after.map((a) => new URL(a.href).searchParams.get('utm_content'))).toEqual(['reward', 'reward', 'reward']);
    expect(after.slice(1).map((a) => a.textContent)).toEqual(['Create Kinkverse profile', 'Good Boys Club boutique']);
    expect(after.every((a) => a.target === '_blank' && a.rel === 'noopener noreferrer')).toBe(true);
  });
});

describe('the reward', () => {
  it('strikes a flag on the badge for every language spoken', () => {
    start({ saved: { played: true, known: 'en', target: 'fr', name: 'REX', best: { 'de:1': done(), 'ja:1': done() } } });
    enter();
    playRound('en', 'fr');
    const tag = document.querySelector('.tag-reward')!;
    expect(tag.querySelectorAll('svg svg')).toHaveLength(3);
    expect(tag.getAttribute('aria-label')).toBe('REX, Français, 7/7, BON CHIEN, Deutsch, 日本語');
    expect([...tag.querySelectorAll('text')].map((node) => node.textContent)).toEqual(['REX', 'FRANÇAIS', '7/7', 'BON CHIEN']);
    // No row of flags under the badge any more.
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('has one card to post, the barks badge, and carries the name in the link', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    start({ saved: { played: true, known: 'en', target: 'fr', name: 'REX', best: { 'fr:1': done(), 'de:1': done(), 'ja:1': done() } } });
    fireEvent.click(card());
    enter();
    for (let i = 0; i < 4; i += 1) matchPair('en');
    await runOut();
    const tag = document.querySelector('.tag-reward')!;
    expect([...tag.querySelectorAll('text')].map((node) => node.textContent)).toEqual(['REX', 'BARKS CHALLENGE', '4']);
    expect(tag.querySelectorAll('svg svg')).toHaveLength(3);
    expect(tag.getAttribute('aria-label')).toBe('REX, barks challenge, 4, Français, Deutsch, 日本語');
    fireEvent.click(button(en.showOff));
    expect(document.querySelectorAll('.share-card')).toHaveLength(1);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(document.querySelector('.share-text')!.textContent).toBe([
      'Good Boys Club · barks challenge · 4',
      '🇫🇷🇩🇪🇯🇵',
      '4 pairs. your turn:',
      'https://barks.goodboys.club/c/?s=4&l=fr.de.ja&n=REX',
    ].join('\n'));
  });

  it('asks the name in plain words after the challenge, and stamps it as it is typed', async () => {
    const { store } = start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done() } } });
    fireEvent.click(card());
    enter();
    matchPair('en');
    await runOut();
    const field = screen.getByLabelText(en.nameAsk) as HTMLInputElement;
    expect(field.value).toBe('');
    const stamped = () => [...document.querySelectorAll('.tag-reward text')].map((node) => node.textContent);
    expect(stamped()).toEqual(['BARKS', 'CHALLENGE', '1']);
    fireEvent.change(field, { target: { value: 'good boy rex and more' } });
    // Twelve characters at most, saved at once, on the badge at once.
    expect(field.value).toBe('good boy rex');
    expect(store.get().name).toBe('good boy rex');
    expect(stamped()).toEqual(['GOOD BOY REX', 'BARKS CHALLENGE', '1']);
    // Escape leaves the field, not the screen.
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(document.querySelector('.reward')).toBeTruthy();
    fireEvent.click(button(en.showOff));
    expect(document.querySelector('.share-text')!.textContent).toContain('&n=good+boy+rex');
  });

  it('gives the treat once the five levels of a language are done, and keeps it on the home screen', () => {
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    const { store } = start({ saved: { played: true, known: 'en', target: 'fr', best: { 'fr:1': done(), 'fr:2': done(), 'fr:3': done(), 'fr:4': done() } } });
    // Four levels of five: nothing yet.
    expect(document.querySelector('.gift')).toBeNull();
    enter();
    playRound('en', 'fr');
    expect(screen.getByText(en.gift.earned)).toBeTruthy();
    const gift = document.querySelector<HTMLAnchorElement>('.gift')!;
    // A price tag for the eye, one sentence for a screen reader.
    expect([...gift.querySelectorAll('[aria-hidden="true"]:not(svg)')].map((e) => e.textContent)).toEqual(['−15%', 'QR Padlock + Heavy Chain']);
    expect(gift.querySelector('.sr-only')!.textContent).toBe('15% off the QR Padlock + Heavy Chain');
    expect(gift.querySelector('.gift-code')!.textContent).toBe('code BARKS15');
    expect(gift.href).toBe('https://boutique.goodboys.club/products/bundle-qr-padlock-heavy-chain?utm_source=barks&utm_medium=referral&utm_campaign=barks&utm_content=gift_reward');
    expect([gift.target, gift.rel]).toEqual(['_blank', 'noopener noreferrer']);
    // The link is a plain one: the tap also copies the code.
    gift.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(gift);
    expect(write).toHaveBeenCalledWith('BARKS15');
    fireEvent.click(button(en.exit));
    expect(new URL(document.querySelector<HTMLAnchorElement>('.start .gift')!.href).searchParams.get('utm_content')).toBe('gift_home');
    // At the 18+ door of the next launch the home screen stays short: the reward is back once in.
    cleanup();
    start({ saved: store.get() });
    expect(document.querySelector('.gift')).toBeNull();
    expect(document.querySelectorAll('.outside a')).toHaveLength(2);
  });

  it('tells the page when a new version may be shown: on the home screen, never on a run or its result', () => {
    const { session } = start();
    expect(session).toEqual({ adult: false, busy: false });
    enter();
    expect(session).toEqual({ adult: true, busy: true });
    playRound('en', 'fr');
    expect(document.querySelector('.reward')).toBeTruthy();
    expect(session.busy).toBe(true);
    fireEvent.click(button(en.exit));
    expect(session.busy).toBe(false);
  });

  it('a duel link with nothing to borrow runs on the language about to be learned, and the card shows it', () => {
    start({ challenge: { langs: ['en'], pairs: 2, name: '' } });
    expect(document.querySelectorAll('.challenge-flags .flag')).toHaveLength(1);
    enter();
    expect(new Set(column('last').map((b) => b.lang))).toEqual(new Set(['fr']));
  });

  it('asks no name after a level: only the challenge is shared', () => {
    start();
    enter();
    playRound('en', 'fr');
    expect(screen.queryByLabelText(en.nameAsk)).toBeNull();
    expect(document.querySelectorAll('.reward input')).toHaveLength(0);
  });

  it('contacts nobody during a whole game', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    const beacon = vi.fn();
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    start();
    enter();
    playRound('en', 'fr', [2]);
    fireEvent.click(button(en.nextLevel));
    // Barks have just opened: the level-up offers them.
    fireEvent.click(button(/barks/));
    matchPair('en');
    await runOut();
    expect(heading().textContent).toBe(en.z.done(1));
    expect(fetched).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    expect(document.querySelectorAll('script[src], iframe, link[rel="preconnect"]')).toHaveLength(0);
  });
});
