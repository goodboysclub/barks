import { useCallback, useEffect, useRef, useState } from 'react';
import type { Sfx } from '../audio/sfx.ts';
import { RULES, levelOf, pause, remaining, resume, tap, tick, type Card, type Side, type BarksState } from '../game/barks.ts';
import type { Rng } from '../game/rng.ts';
import { HTML_LANG, typo } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import type { Challenge } from '../share/challenge.ts';
import { Flag } from './Flags.tsx';
import { CloseIcon } from './Icons.tsx';
import { buzz } from './motion.ts';
import { SoundToggle } from './SoundToggle.tsx';

/** The board stays up for a moment when the clock runs out, so the end is seen. */
const END_MS = 900;
const FLASH_MS = 380;
/** Left column on 1-5, right column on 6-0. */
const KEYS: Record<string, [Side, number]> = {
  1: ['left', 0], 2: ['left', 1], 3: ['left', 2], 4: ['left', 3], 5: ['left', 4],
  6: ['right', 0], 7: ['right', 1], 8: ['right', 2], 9: ['right', 3], 0: ['right', 4],
};

interface Props {
  readonly t: Strings;
  readonly game: BarksState;
  /** Who to beat, when played from a duel link. */
  readonly duel: Challenge | null;
  readonly sound: boolean;
  readonly sfx: Sfx;
  readonly rng?: Rng;
  onSound(): void;
  onExit(): void;
  onFinish(state: BarksState): void;
}

/** The challenge: match pairs across every language earned, against a clock that keeps shortening. No voice here. */
export function Barks({ t, game, duel, sound, sfx, rng = Math.random, onSound, onExit, onFinish }: Props) {
  const [state, setState] = useState(game);
  const live = useRef(game);
  const bar = useRef<HTMLSpanElement>(null);
  const ended = useRef(false);
  const streak = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [flash, setFlash] = useState<BarksState['last']>(null);

  const settle = useCallback((after: BarksState) => {
    if (after === live.current) return;
    live.current = after;
    setState(after);
    if (after.status === 'over' && !ended.current) {
      ended.current = true;
      sfx.finish();
      setTimeout(() => onFinish(after), END_MS);
    }
  }, [onFinish, sfx]);

  const press = useCallback((side: Side, slot: number) => {
    const before = live.current;
    const after = tap(before, { side, slot }, performance.now(), rng);
    if (after === before) return;
    if (after.last && after.last.n !== before.last?.n) {
      setFlash(after.last);
      if (after.last.kind === 'match') {
        streak.current += 1;
        sfx.clink(Math.min(6, streak.current - 1));
        buzz(10);
      } else {
        streak.current = 0;
        sfx.error();
        buzz([10, 40, 10]);
      }
    } else {
      sfx.click();
    }
    settle(after);
  }, [rng, settle, sfx]);

  // The leash: drawn every frame straight on the bar, so the board itself only renders on a tap.
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const now = performance.now();
      settle(tick(live.current, now));
      const left = remaining(live.current, now) / RULES.leash;
      if (bar.current) {
        bar.current.style.transform = `scaleX(${left.toFixed(4)})`;
        bar.current.dataset.low = String(left < 0.25);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const onVisibility = () => settle(document.hidden ? pause(live.current, performance.now()) : resume(live.current, performance.now()));
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [settle]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
      } else if (KEYS[event.key]) {
        event.preventDefault();
        press(...KEYS[event.key]!);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, press]);

  const over = state.status === 'over';
  const level = levelOf(state.pairs);
  const flashOf = (side: Side, slot: number) => (flash && flash[side] === slot ? `is-${flash.kind}` : '');

  const column = (side: Side, cards: readonly (Card | null)[]) => (
    <div className="barks-column" role="group" aria-label={side === 'left' ? t.iSpeak : t.teachMe}>
      {cards.map((card, slot) => {
        const picked = state.picked?.side === side && state.picked.slot === slot;
        return card ? (
          <button
            key={slot}
            type="button"
            className={`barks-card ${flashOf(side, slot)}`}
            aria-pressed={picked}
            disabled={over}
            lang={HTML_LANG[card.lang]}
            onClick={() => press(side, slot)}
          >
            {side === 'right' && state.langs.length > 1 && <Flag lang={card.lang} />}
            <span>{typo(card.text, card.lang)}</span>
          </button>
        ) : <span key={slot} className={`barks-card is-empty ${flashOf(side, slot)}`} aria-hidden="true" />;
      })}
    </div>
  );

  return (
    <main className="view barks">
      <header className="top-bar">
        <button type="button" className="icon-button" aria-label={t.exit} onClick={onExit}><CloseIcon /></button>
        <h1 ref={heading} tabIndex={-1} className="barks-title">{t.stage('barks')}</h1>
        <SoundToggle on={sound} label={t.sound} onToggle={onSound} />
      </header>

      <div className="barks-score">
        <p className="barks-pairs" role="status">
          <strong key={state.pairs}>{state.pairs}</strong>
          <span className="sr-only">{t.pairs(state.pairs)}</span>
        </p>
        <p className="barks-note">
          {over ? t.z.time
            : state.status === 'ready' ? (duel === null ? t.z.how : t.z.challenge(duel.name, duel.pairs))
              : level > 0 ? <b key={level}>{t.z.faster}</b>
                : state.langs.length > 1 ? t.z.mixed : t.z.sub}
        </p>
      </div>

      <div className="leash" role="img" aria-label={t.z.leash}>
        <span ref={bar} className="leash-left" />
      </div>

      <div className={`barks-board ${over ? 'is-over' : ''}`}>
        {column('left', state.left)}
        {column('right', state.right)}
      </div>
    </main>
  );
}
