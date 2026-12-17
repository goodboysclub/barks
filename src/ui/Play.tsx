import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Sfx } from '../audio/sfx.ts';
import type { ClipId, Voice } from '../audio/voice.ts';
import { BARK_ID, type RowId } from '../data/vocab.ts';
import {
  currentIndex, currentQuestion, isNewPraise, isReady, praiseOf, reduce, scoreOf,
  type Action, type ChoiceQuestion, type Question, type RoundState, type TilesQuestion,
} from '../game/round.ts';
import { IDLE, clock, read, start, stop, toSeconds } from '../game/stopwatch.ts';
import { HTML_LANG, typo, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { CheckIcon, CloseIcon, RingIcon, SoundIcon } from './Icons.tsx';
import { buzz } from './motion.ts';
import { SoundToggle } from './SoundToggle.tsx';
import { Strap } from './Strap.tsx';

const HINT_MS = 3000;
const NEXT_GUARD_MS = 300;
/** The handler speaks once the clink has rung. */
const PRAISE_DELAY_MS = 260;
const BARK_DELAY_MS = 520;

interface Props {
  readonly t: Strings;
  readonly round: RoundState;
  readonly sound: boolean;
  readonly sfx: Sfx;
  readonly voice: Voice;
  onSound(): void;
  onExit(): void;
  /** `seconds`: time spent answering the seven questions. Feedback and reviews are not counted. */
  onFinish(state: RoundState, seconds: number): void;
}

export function Play({ t, round, sound, sfx, voice, onSound, onExit, onFinish }: Props) {
  const [state, setState] = useState(round);
  const [hintShown, setHintShown] = useState(false);
  /** The heard line, shown in writing: asked for, or nothing could be played. */
  const [shown, setShown] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const live = useRef(round);
  const checkedAt = useRef(0);
  const watch = useRef(IDLE);
  const speech = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prompt = useRef<HTMLHeadingElement>(null);
  const screen = useRef<HTMLElement>(null);
  const tight = useRef({ key: '', notch: 0 });

  const question = currentQuestion(state);
  const questionKey = `${state.phase}-${state.position}`;
  const checked = state.status === 'checked';
  const ready = isReady(state);
  const { known, target } = state;
  const listening = question.kind === 'choice' && question.mode === 'listen';
  /** Heard, not read: only while the sound is on and the line has not been asked for in writing. */
  const hidden = listening && sound && !shown && !checked;

  /** The handler says a line, now or once the sound effect has rung. */
  const say = useCallback((id: ClipId, { slow = false, after = 0, lang }: { slow?: boolean; after?: number; lang?: Lang } = {}) => {
    clearTimeout(speech.current);
    const speak = () => void voice.speak(lang ?? live.current.target, id, { slow });
    if (after > 0) speech.current = setTimeout(speak, after);
    else speak();
  }, [voice]);

  // The ref moves synchronously, so a double tap never sees a stale state.
  const dispatch = useCallback((action: Action) => {
    const before = live.current;
    const now = performance.now();
    if (action.type === 'next' && now - checkedAt.current < NEXT_GUARD_MS) return;
    const after = reduce(before, action);
    if (after === before) return;
    live.current = after;
    const asked = currentQuestion(before);

    if (action.type === 'check') {
      checkedAt.current = now;
      watch.current = stop(watch.current, now);
      setElapsed(read(watch.current, now));
      setHintShown(false);
      const isBark = asked.kind === 'choice' && asked.isBark;
      if (after.correct) {
        sfx.clink(after.phase === 'review' ? 2 : scoreOf(after) - 1);
        if (isBark) sfx.yip(after.target === 'de' ? 2 : 1);
        buzz(12);
        const praise = praiseOf(after);
        if (praise) say(praise.id, { after: isBark ? BARK_DELAY_MS : PRAISE_DELAY_MS });
      } else {
        sfx.error();
        buzz([10, 40, 10]);
        say(asked.rowId, { after: PRAISE_DELAY_MS });
      }
    } else {
      sfx.click();
      if (action.type === 'select' && asked.kind === 'choice' && asked.mode === 'read') {
        // Tap a line in the language you are learning and the handler says it.
        const option = asked.options.find((o) => o.id === action.id);
        if (option) say(asked.isBark ? BARK_ID : (option.id as RowId), { lang: option.lang });
      }
      if (action.type === 'next') {
        clearTimeout(speech.current);
        voice.stop();
        if (after.phase === 'main' && after.status === 'answering') watch.current = start(watch.current, now);
      }
    }
    if (after.phase === 'done') onFinish(after, toSeconds(read(watch.current, now)));
    else setState(after);
  }, [onFinish, say, sfx, voice]);

  const beg = useCallback(() => {
    const asked = currentQuestion(live.current);
    dispatch({ type: 'hint' });
    setHintShown(true);
    if (asked.kind !== 'choice' || asked.mode === 'read') say(asked.rowId);
  }, [dispatch, say]);

  // The stopwatch: runs while a question of the seven is open and the page is in view.
  useEffect(() => {
    watch.current = start(IDLE, performance.now());
    const tick = setInterval(() => setElapsed(read(watch.current, performance.now())), 250);
    const onVisibility = () => {
      const now = performance.now();
      const open = live.current.phase === 'main' && live.current.status === 'answering';
      watch.current = document.hidden || !open ? stop(watch.current, now) : start(watch.current, now);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    voice.warm(round.target);
    return () => {
      clearTimeout(speech.current);
      voice.stop();
    };
  }, [round.target, voice]);

  useEffect(() => {
    if (!hintShown) return;
    const timer = setTimeout(() => setHintShown(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hintShown]);

  useLayoutEffect(() => {
    setHintShown(false);
    setShown(false);
    prompt.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [questionKey]);

  // A question taller than the screen is set tighter, one notch at a time, before it is seen.
  // It keeps its notch until the next question, so nothing moves while answering.
  useLayoutEffect(() => {
    const view = screen.current;
    if (!view) return;
    const page = document.documentElement;
    if (tight.current.key !== questionKey) tight.current = { key: questionKey, notch: 0 };
    view.dataset.tight = String(tight.current.notch);
    while (tight.current.notch < 2 && page.scrollHeight > page.clientHeight) {
      tight.current.notch += 1;
      view.dataset.tight = String(tight.current.notch);
    }
  });

  // A heard question speaks as it opens. If nothing can be played, it is shown in writing instead.
  useEffect(() => {
    const asked = currentQuestion(live.current);
    if (asked.kind !== 'choice' || asked.mode !== 'listen' || !sound || live.current.status !== 'answering') return;
    let current = true;
    void voice.speak(live.current.target, asked.rowId).then((played) => {
      if (current && !played) setShown(true);
    });
    return () => {
      current = false;
    };
  }, [questionKey, sound, voice]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const now = live.current;
      const asked = currentQuestion(now);
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
      } else if (event.key === 'Enter') {
        if (event.repeat) return event.preventDefault();
        const focused = event.target instanceof Element ? event.target.closest('button, input') : null;
        // Let a focused button do its own job, unless it is an answer already chosen.
        const isAnswer = focused?.matches('input, .tile[aria-pressed="true"]') ?? false;
        if (focused && !(isAnswer && (isReady(now) || now.status === 'checked'))) return;
        event.preventDefault();
        dispatch({ type: now.status === 'checked' ? 'next' : 'check' });
      } else if (/^[1-5]$/.test(event.key)) {
        const at = Number(event.key) - 1;
        const pick = asked.kind === 'choice' ? asked.options[at] : asked.bank[at];
        if (pick) dispatch({ type: asked.kind === 'choice' ? 'select' : 'place', id: pick.id });
      } else if (event.key === 'Backspace' && asked.kind === 'tiles') {
        const last = now.slots.findLast((slot) => slot !== null);
        if (last) dispatch({ type: 'unplace', id: last });
      } else if (event.key.toLowerCase() === 'h' && now.status === 'answering') {
        beg();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [beg, dispatch, onExit]);

  const isBark = question.kind === 'choice' && question.isBark;
  const heading = isBark ? t.barkQuestion(target)
    : listening ? typo(question.answer, target) : typo(question.source, known);
  const headingLang = listening ? target : known;
  const cue = question.kind === 'tiles' ? t.cueBuild(target)
    : isBark ? t.cueBark(target)
      : listening ? (hidden ? t.cueListen : t.cueMeans) : t.cue(question.speaker, target);

  return (
    <main className="view play" ref={screen}>
      <header className="top-bar">
        <button type="button" className="icon-button" aria-label={t.exit} onClick={onExit}><CloseIcon /></button>
        <Strap state={state} t={t} />
        <SoundToggle on={sound} label={t.sound} onToggle={onSound} />
      </header>
      <p className="meta">
        <span>{t.level(state.deck)}</span>
        <span className="chrono" role="timer" aria-label={t.time}>{clock(Math.floor(elapsed / 1000))}</span>
      </p>

      <div className="ask">
        <p className="cue">{state.phase === 'review' && <b>{t.onceMore} · </b>}{cue}</p>
        {hidden ? (
          <h1 key={questionKey} ref={prompt} tabIndex={-1} className="prompt prompt-heard">
            <span className="sr-only">{t.cueListen}</span>
            <span className="wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          </h1>
        ) : (
          <h1 key={questionKey} ref={prompt} tabIndex={-1} lang={HTML_LANG[headingLang]} {...fit(heading)}>{heading}</h1>
        )}
        {listening && sound && (
          <p className="hear">
            <button type="button" className="hear-button" onClick={() => say(question.rowId)}><SoundIcon on />{t.listen}</button>
            <button type="button" className="hear-button" onClick={() => say(question.rowId, { slow: true })}>
              <span className="half" aria-hidden="true">½</span>{t.slower}
            </button>
            {hidden && <button type="button" className="text-button" onClick={() => setShown(true)}>{t.cantListen}</button>}
          </p>
        )}
      </div>

      <div className={`answers ${checked && !state.correct ? 'nudge' : ''}`} key={questionKey}>
        {question.kind === 'choice'
          ? <Choices question={question} state={state} t={t} dispatch={dispatch} legend={hidden ? t.cueListen : heading} />
          : <Tiles question={question} state={state} t={t} dispatch={dispatch} />}
      </div>

      <div className="say">
        <div role="status" aria-live="polite">
          {checked ? <Feedback state={state} question={question} t={t} />
            : hintShown ? (
              <p className="told">
                <span className="lead">{t.hintGiven}</span>
                {listening
                  ? <strong lang={HTML_LANG[known]}>{typo(question.source, known)}</strong>
                  : <strong lang={HTML_LANG[target]}>{typo(question.answer, target)}</strong>}
              </p>
            ) : null}
        </div>
        {!checked && !hintShown && <button type="button" className="text-button" onClick={beg}>{t.hint}</button>}
        {checked && sound && !listening && (
          // Once answered, the line can be heard again, at full speed or slowly.
          <p className="replay">
            <button type="button" className="icon-button" aria-label={t.listen} onClick={() => say(question.rowId)}><SoundIcon on /></button>
            <button type="button" className="icon-button half" aria-label={t.slower} onClick={() => say(question.rowId, { slow: true })}>½</button>
          </p>
        )}
      </div>

      <div className="action-bar">
        <button
          type="button"
          className="primary"
          disabled={!checked && !ready}
          onClick={() => dispatch({ type: checked ? 'next' : 'check' })}
        >
          {checked ? t.next : t.check}
        </button>
      </div>
    </main>
  );
}

const WIDE = /[\u2E80-\u9FFF\uFF00-\uFFEF]/;
/** Greek and Cyrillic are drawn in the relay face, which runs wider. */
const BROAD = /[\u0370-\u03FF\u0400-\u04FF]/;
const THIN = /[\s!?.,;:'’«»“”„·¡¿-]/;

/** How long a line runs, in ems of the stamp face. Chinese and Japanese signs are as wide as they are tall. */
const widthOf = (text: string): number =>
  Array.from(text).reduce((sum, sign) => sum + (WIDE.test(sign) ? 1 : THIN.test(sign) ? 0.26 : BROAD.test(sign) ? 0.6 : 0.5), 0);

/**
 * Short lines get shouted, long ones stay readable, and none takes more room than the screen has:
 * one line up to ten signs, two beyond, three for the longest. `--fit` is the width the type must fit, in ems.
 */
function fit(text: string): { className: string; style: CSSProperties } {
  const signs = Array.from(text).length;
  const size = signs <= 6 ? 'xl' : signs <= 10 ? 'l' : signs <= 20 ? 'm' : 's';
  const lines = signs <= 10 ? 1 : signs <= 34 ? 2 : 3;
  // A wrapped line never breaks exactly in the middle.
  const spread = lines === 1 ? 1 : 1.14;
  return { className: `prompt prompt-${size}`, style: { '--fit': ((widthOf(text) * spread) / lines).toFixed(2) } as CSSProperties };
}

interface AnswerProps<Q extends Question> {
  readonly question: Q;
  readonly state: RoundState;
  readonly t: Strings;
  dispatch(action: Action): void;
}

function Choices({ question, state, t, dispatch, legend }: AnswerProps<ChoiceQuestion> & { legend: string }) {
  const checked = state.status === 'checked';
  return (
    <fieldset className="keys">
      <legend className="sr-only">{legend}</legend>
      {question.options.map((option) => {
        const chosen = state.selected === option.id;
        const right = checked && option.id === question.correctId;
        const missed = checked && chosen && !right;
        return (
          <label key={option.id} className={`key ${right ? 'is-right' : missed ? 'is-missed' : ''}`}>
            <input
              type="radio"
              name={`answer-${currentIndex(state)}-${state.phase}`}
              className="sr-only"
              checked={chosen}
              disabled={checked}
              onChange={() => dispatch({ type: 'select', id: option.id })}
            />
            <span className="hole" aria-hidden="true">{right ? <CheckIcon /> : missed ? <RingIcon /> : null}</span>
            <span lang={HTML_LANG[option.lang]}>{typo(option.text, option.lang)}</span>
            {(right || missed) && <span className="sr-only">, {right ? t.isRight : t.isWrong}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

function Tiles({ question, state, t, dispatch }: AnswerProps<TilesQuestion>) {
  const checked = state.status === 'checked';
  const textOf = (id: string) => typo(question.bank.find((tile) => tile.id === id)?.text ?? '', state.target);
  const outcome = checked ? (state.correct ? 'is-right' : 'is-missed') : '';
  return (
    <div className="tiles" lang={HTML_LANG[state.target]}>
      <div role="group" aria-label={t.yourAnswer} className={`slots ${outcome}`}>
        {state.slots.map((id, i) => (id === null
          ? <span key={i} className="slot" aria-hidden="true" />
          : (
            <button key={i} type="button" className="tile placed" disabled={checked} onClick={() => dispatch({ type: 'unplace', id })}>
              {textOf(id)}
            </button>
          )))}
      </div>
      <div role="group" aria-label={t.words} className="bank">
        {question.bank.map((tile) => {
          const used = state.slots.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              className="tile"
              aria-pressed={used}
              disabled={checked}
              onClick={() => dispatch({ type: used ? 'unplace' : 'place', id: tile.id })}
            >
              {typo(tile.text, state.target)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Feedback({ state, question, t }: { state: RoundState; question: Question; t: Strings }) {
  const praise = praiseOf(state);
  if (praise) {
    return (
      <p className="praise">
        <CheckIcon />
        <strong lang={HTML_LANG[state.target]}>{typo(praise.text, state.target)}</strong>
        {isNewPraise(state) && <span className="gloss">{t.gloss[praise.means]}</span>}
      </p>
    );
  }
  const listening = question.kind === 'choice' && question.mode === 'listen';
  const picked = question.kind === 'choice' && question.isBark ? question.options.find((o) => o.id === state.selected) : undefined;
  const lead = picked ? t.thatIs(picked.lang) : listening ? t.means : state.phase === 'review' ? t.wrongAgain : t.wrong;
  return (
    <p className="told missed">
      <span className="lead"><RingIcon />{lead}</span>
      {listening
        ? <strong lang={HTML_LANG[state.known]}>{typo(question.source, state.known)}</strong>
        : <strong lang={HTML_LANG[state.target]}>{typo(question.answer, state.target)}</strong>}
    </p>
  );
}
