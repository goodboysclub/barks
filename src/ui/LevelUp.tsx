import { useEffect, useRef } from 'react';
import type { DeckId, Stage } from '../data/vocab.ts';
import type { Saved } from '../game/storage.ts';
import { ENDONYM, HTML_LANG, type Lang } from '../i18n/lang.ts';
import { levelOf, type Strings } from '../i18n/strings.ts';
import { Flag } from './Flags.tsx';
import { CloseIcon } from './Icons.tsx';
import { Path } from './Path.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { Mascot } from './Mascot.tsx';

interface Props {
  readonly t: Strings;
  readonly saved: Saved;
  readonly known: Lang;
  readonly target: Lang;
  /** The level about to start. */
  readonly stage: DeckId;
  /** Levels the last round opened. */
  readonly opened: readonly Stage[];
  readonly sound: boolean;
  onSound(): void;
  onExit(): void;
  onStart(stage: Stage): void;
}

/** Between two levels: where you are on the leash, what just opened, what the handler wants next. */
export function LevelUp({ t, saved, known, target, stage, opened, sound, onSound, onExit, onStart }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const fresh = opened.includes(stage);
  const bonus = opened.includes('barks');

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  return (
    <main className="view levelup">
      <header className="top-bar">
        <button type="button" className="icon-button" aria-label={t.exit} onClick={onExit}><CloseIcon /></button>
        <p className="levelup-lang">
          <Flag lang={target} /><span lang={HTML_LANG[target]}>{ENDONYM[target]}</span>
        </p>
        <SoundToggle on={sound} label={t.sound} onToggle={onSound} />
      </header>

      <div className="levelup-body">
        <div className="levelup-number-wrap">
          <Mascot pose="puppy" className="mascot-levelup" animate="bounce" />
          <p className={`level-number ${fresh ? 'is-fresh' : ''}`} aria-hidden="true">{levelOf(stage)}</p>
        </div>
        <h1 ref={heading} tabIndex={-1}>{t.level(stage)}</h1>
        {fresh && <p className="unlocked">{t.unlocked}</p>}
        {t.intro(stage) && <p className="intro">{t.intro(stage)}</p>}
        <Path t={t} saved={saved} known={known} target={target} selected={stage} opened={opened} />
      </div>

      <div className="action-bar">
        <button type="button" className="primary" onClick={() => onStart(stage)}>{t.start(stage)}</button>
        {bonus && (
          <button type="button" className="secondary is-challenge" onClick={() => onStart('barks')}>
            {t.stage('barks')} · {t.unlocked}
          </button>
        )}
      </div>
    </main>
  );
}
