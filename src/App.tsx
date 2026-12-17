import { useCallback, useEffect, useState } from 'react';
import type { Sfx } from './audio/sfx.ts';
import type { Voice } from './audio/voice.ts';
import { DECKS, STAGES, type DeckId, type Stage } from './data/vocab.ts';
import { createRound, scoreOf, type RoundState } from './game/round.ts';
import type { Rng } from './game/rng.ts';
import { barkLangs, cleared, isOpen, nextUp, spoken, type Saved, type Store } from './game/storage.ts';
import { createBarks, type BarksState } from './game/barks.ts';
import { HTML_LANG, LANGS, defaultTarget, detectKnown, type Lang } from './i18n/lang.ts';
import { STRINGS } from './i18n/strings.ts';
import type { Challenge } from './share/challenge.ts';
import type { Result } from './share/text.ts';
import { LevelUp } from './ui/LevelUp.tsx';
import { Play } from './ui/Play.tsx';
import { Reward } from './ui/Reward.tsx';
import { Start } from './ui/Start.tsx';
import { Barks } from './ui/Barks.tsx';

export interface AppProps {
  readonly store: Store;
  readonly sfx: Sfx;
  readonly voice: Voice;
  /** Memory only: every fresh launch asks again. `busy` anywhere but on the home screen. */
  readonly session: { adult: boolean; busy?: boolean };
  readonly languages: readonly string[];
  readonly challenge: Challenge | null;
  readonly rng?: Rng;
}

interface Choice {
  readonly known: Lang;
  readonly target: Lang;
}

type View =
  | { readonly name: 'start'; readonly returning: boolean }
  | { readonly name: 'play'; readonly id: number; readonly round: RoundState }
  | { readonly name: 'barks'; readonly id: number; readonly game: BarksState }
  | { readonly name: 'reward'; readonly result: Result; readonly improved: boolean; readonly opened: readonly Stage[] }
  | { readonly name: 'levelup'; readonly stage: DeckId; readonly opened: readonly Stage[] };

/**
 * The languages a challenge mixes: the player's own.
 * A newcomer following a duel link has none yet: he borrows the sender's, or plays on the one he is about to learn.
 */
function boardLangs(saved: Saved, { known, target }: Choice, challenge: Challenge | null): readonly Lang[] {
  const mine = barkLangs(saved, known);
  if (mine.length > 0 || !challenge) return mine;
  const theirs = challenge.langs.filter((lang) => lang !== known);
  return theirs.length > 0 ? theirs : [target];
}

function firstChoice(saved: Saved, languages: readonly string[]): Choice {
  const known = saved.known ?? detectKnown(languages);
  return { known, target: saved.target && saved.target !== known ? saved.target : defaultTarget(known) };
}

/** The first language, after `target`, that the player does not bark in yet. */
function nextToLearn(saved: Saved, known: Lang, target: Lang): Lang | null {
  const from = LANGS.indexOf(target);
  const order = [...LANGS.slice(from + 1), ...LANGS.slice(0, from)];
  const barks = spoken(saved);
  return order.find((lang) => lang !== known && !barks.includes(lang)) ?? null;
}

export function App({ store, sfx, voice, session, languages, challenge, rng = Math.random }: AppProps) {
  const [saved, setSaved] = useState(() => store.get());
  const [choice, setChoice] = useState(() => firstChoice(store.get(), languages));
  /** The level picked by hand. Otherwise the game proposes the next one to earn. */
  const [picked, setPicked] = useState<Stage | null>(() => (challenge ? 'barks' : null));
  const [view, setView] = useState<View>({ name: 'start', returning: false });
  const [adult, setAdult] = useState(session.adult);
  const t = STRINGS[choice.known];
  const stage = picked ?? nextUp(saved, choice.target);
  /** False while the level picked is still padlocked. A duel link opens the challenge for a newcomer too. */
  const open = (stage === 'barks' && challenge !== null) || isOpen(saved, choice.known, choice.target, stage);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[choice.known];
  }, [choice.known]);

  // A new version never lands on a run or on its result: main.tsx reads this before it reloads.
  useEffect(() => {
    session.busy = view.name !== 'start';
  }, [session, view.name]);

  const choose = (next: Choice) => {
    setChoice(next);
    setPicked(null);
    setSaved(store.update(next));
  };
  const setKnown = (known: Lang) => choose({ known, target: known === choice.target ? choice.known : choice.target });
  const setTarget = (target: Lang) => choose({ target, known: target === choice.known ? choice.target : choice.known });

  const setSound = useCallback((sound: boolean) => {
    sfx.setEnabled(sound);
    voice.setEnabled(sound);
    setSaved(store.update({ sound }));
  }, [sfx, store, voice]);

  const begin = (at: Stage, next: Choice = choice) => {
    const before = store.get();
    setChoice(next);
    setPicked(at);
    setSaved(store.update({ ...next, played: true }));
    const id = Date.now();
    if (at === 'barks') {
      // Every language the player barks in, duel or not.
      const langs = boardLangs(before, next, challenge);
      setView({ name: 'barks', id, game: createBarks(next.known, langs.length > 0 ? langs : [next.target], rng) });
    } else {
      setView({ name: 'play', id, round: createRound(next.known, next.target, at, rng) });
    }
  };

  /**
   * The 18+ tap: nothing adult is shown, and nothing makes a sound, before it.
   * It starts what is picked. A padlocked level stays shut: the next one to earn starts in its place.
   */
  const enter = (sound: boolean) => {
    session.adult = true;
    setAdult(true);
    setSound(sound);
    voice.unlock();
    begin(open ? stage : nextUp(saved, choice.target));
  };

  const toggleSound = () => {
    const sound = !saved.sound;
    setSound(sound);
    if (sound) sfx.clink();
  };

  const goHome = useCallback(() => {
    setPicked(null);
    setView({ name: 'start', returning: true });
  }, []);

  /** Levels that this result has just taken the padlock off. */
  const openedBy = (before: Saved, after: Saved, { known, target }: Choice) =>
    STAGES.filter((s) => !isOpen(before, known, target, s) && isOpen(after, known, target, s));

  const finishRound = useCallback((state: RoundState, seconds: number) => {
    const { known, target, deck } = state;
    const score = scoreOf(state);
    const before = store.get();
    const { saved: after, improved } = store.recordRound(target, deck, { score, seconds });
    setSaved(after);
    sfx.finish();
    setView({
      name: 'reward',
      improved,
      opened: openedBy(before, after, { known, target }),
      result: { kind: 'round', known, target, deck, score, seconds },
    });
  }, [sfx, store]);

  const finishBarks = useCallback((state: BarksState) => {
    const { known, langs, pairs } = state;
    const { saved: after, improved } = store.recordBarks({ pairs, langs });
    setSaved(after);
    setView({
      name: 'reward', improved, opened: [],
      result: { kind: 'barks', known, langs, pairs, rival: challenge ? challenge.pairs : null, rivalName: challenge?.name ?? '' },
    });
  }, [challenge, store]);

  if (view.name === 'play') {
    return (
      <Play
        key={view.id} t={t} round={view.round} sound={saved.sound} sfx={sfx} voice={voice}
        onSound={toggleSound} onExit={goHome} onFinish={finishRound}
      />
    );
  }

  if (view.name === 'barks') {
    return (
      <Barks
        key={view.id} t={t} game={view.game} duel={challenge} sound={saved.sound} sfx={sfx} rng={rng}
        onSound={toggleSound} onExit={goHome} onFinish={finishBarks}
      />
    );
  }

  if (view.name === 'reward') {
    const { result } = view;
    const played: Stage = result.kind === 'barks' ? 'barks' : result.deck;
    // After the challenge: back to the level still to earn in this language. After a level: the one that follows.
    const waiting = nextUp(saved, choice.target);
    const after: DeckId | undefined = result.kind === 'barks' ? (waiting === 'barks' ? undefined : waiting) : DECKS[DECKS.indexOf(result.deck) + 1];
    const another = nextToLearn(saved, choice.known, choice.target);
    // Once a language has nothing left to earn comes the first level of the next one.
    const next = after ? { stage: after, target: choice.target, another: false }
      : another ? { stage: 1 as DeckId, target: another, another: true } : null;
    return (
      <Reward
        t={t}
        result={result}
        improved={view.improved}
        next={next}
        spoken={spoken(saved)}
        name={saved.name}
        gift={result.kind === 'round' && cleared(saved, result.target) === DECKS.length}
        sound={saved.sound}
        onSound={toggleSound}
        onName={(name) => setSaved(store.update({ name }))}
        onPoke={() => sfx.clink()}
        onExit={goHome}
        onAgain={() => begin(played)}
        onNext={() => {
          if (!next) return;
          if (next.target !== choice.target) choose({ known: choice.known, target: next.target });
          setPicked(next.stage);
          setView({ name: 'levelup', stage: next.stage, opened: view.opened });
        }}
        barksFresh={view.opened.includes('barks')}
        onBarks={() => begin('barks')}
      />
    );
  }

  if (view.name === 'levelup') {
    return (
      <LevelUp
        t={t}
        saved={saved}
        known={choice.known}
        target={choice.target}
        stage={view.stage}
        opened={view.opened}
        sound={saved.sound}
        onSound={toggleSound}
        onExit={goHome}
        onStart={(at) => begin(at)}
      />
    );
  }

  const duel = stage === 'barks' ? challenge : null;
  return (
    <Start
      t={t}
      {...choice}
      stage={stage}
      open={open}
      barksOpen={challenge !== null || isOpen(saved, choice.known, choice.target, 'barks')}
      barksLangs={boardLangs(saved, choice, challenge)}
      // Before the 18+ tap the card is a toggle: a second tap goes back to the level that was waiting.
      onBarks={() => (adult ? begin('barks') : setPicked(stage === 'barks' ? null : 'barks'))}
      saved={saved}
      adult={adult}
      duel={duel}
      invited={challenge !== null}
      focusOnMount={view.returning}
      onKnown={setKnown}
      onTarget={setTarget}
      onSwap={() => choose({ known: choice.target, target: choice.known })}
      onStage={setPicked}
      onSound={toggleSound}
      onReset={() => {
        const { sound } = store.get();
        store.reset();
        // Wiping progress must not turn the sound back on for someone who muted it.
        const empty = sound ? store.get() : store.update({ sound });
        setSaved(empty);
        setPicked(null);
        setChoice(firstChoice(empty, languages));
      }}
      onPoke={() => sfx.clink()}
      onEnter={enter}
      onPlay={() => begin(stage)}
    />
  );
}
