import { useEffect, useRef, useState } from 'react';
import { TAG_WIDE } from '../brand/tag.ts';
import { DECKS, type Stage } from '../data/vocab.ts';
import { cleared, gateOf, started, type Saved } from '../game/storage.ts';
import { ENDONYM, HTML_LANG, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { GAME_NAME, GAME_STAMP } from '../links.ts';
import type { Challenge } from '../share/challenge.ts';
import { BrandLabel } from './Brand.tsx';
import { Flag } from './Flags.tsx';
import { PlusIcon, SwapIcon } from './Icons.tsx';
import { LangPicker } from './LangPicker.tsx';
import { Outside } from './Outside.tsx';
import { Path } from './Path.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PokeableTag } from './Tag.tsx';

interface Props {
  readonly t: Strings;
  readonly known: Lang;
  readonly target: Lang;
  readonly stage: Stage;
  /** False while the level picked is still padlocked. */
  readonly open: boolean;
  readonly saved: Saved;
  /** Confirmed for this launch. Until then nothing adult is shown and nothing makes a sound. */
  readonly adult: boolean;
  readonly duel: Challenge | null;
  readonly focusOnMount: boolean;
  onKnown(lang: Lang): void;
  onTarget(lang: Lang): void;
  onSwap(): void;
  onStage(stage: Stage): void;
  onSound(): void;
  onReset(): void;
  onPoke(): void;
  /** The 18+ tap. It also says whether to play with sound. */
  onEnter(sound: boolean): void;
  onPlay(): void;
}

export function Start(props: Props) {
  const { t, known, target, stage, saved, adult, duel, focusOnMount } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const [wipe, setWipe] = useState<'idle' | 'sure' | 'done'>('idle');
  const [picking, setPicking] = useState<'known' | 'target' | null>(null);

  useEffect(() => {
    if (focusOnMount) heading.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  const mine = started(saved);
  const withSound = { label: t.enterSound, run: () => props.onEnter(true) };
  const muted = { label: t.enterMuted, run: () => props.onEnter(false) };
  // The entry taken last time comes first.
  const [first, second] = saved.sound ? [withSound, muted] : [muted, withSound];

  return (
    <main className={`view start ${saved.played ? 'is-back' : ''}`}>
      <div className="start-body">
        <div className="lockup">
          <BrandLabel placement="home" />
          <h1 ref={heading} tabIndex={-1}>
            <PokeableTag
              className="tag-start"
              label={GAME_NAME}
              geometry={TAG_WIDE}
              stamps={[{ text: GAME_STAMP, y: 122, max: 60 }]}
              tilt={-5}
              onPoke={props.onPoke}
            />
          </h1>
        </div>
        <div className="start-top">
          {adult && <SoundToggle on={saved.sound} label={t.sound} onToggle={props.onSound} />}
        </div>
        <p className="tagline">{t.tagline}</p>
        {duel ? (
          <p className="duel">{t.z.challenge(duel.pairs)}</p>
        ) : (
          !saved.played && <p className="joke">{t.joke(target)}</p>
        )}

        <div className="langs">
          <LangButton label={t.iSpeak} lang={known} onClick={() => setPicking('known')} />
          <button type="button" className="icon-button swap" aria-label={t.swap} onClick={props.onSwap}><SwapIcon /></button>
          <LangButton label={t.teachMe} lang={target} onClick={() => setPicking('target')} />
        </div>

        {saved.played && (
          <>
            {/* What is saved, and the way to wipe it, sit with the languages they belong to. */}
            <section className="mine" aria-labelledby="mine-title">
              <div className="mine-head">
                <h2 id="mine-title">{t.yourLangs}</h2>
                <p className="quiet">{wipe === 'done' ? '' : t.saved}</p>
              </div>
              <div className="mine-row">
                {mine.filter((lang) => lang !== known).map((lang) => (
                  <button key={lang} type="button" className="mine-lang" aria-pressed={lang === target} onClick={() => props.onTarget(lang)}>
                    <Flag lang={lang} />
                    <span className="sr-only" lang={HTML_LANG[lang]}>{ENDONYM[lang]}, </span>
                    <span aria-hidden="true">{cleared(saved, lang)}/{DECKS.length}</span>
                    <span className="sr-only">{t.progressOf(cleared(saved, lang), DECKS.length)}</span>
                  </button>
                ))}
                <button type="button" className="mine-lang mine-add" aria-label={t.addLang} onClick={() => setPicking('target')}><PlusIcon /></button>
                <button
                  type="button"
                  className="text-button mine-reset"
                  onClick={() => {
                    if (wipe === 'sure') props.onReset();
                    setWipe(wipe === 'sure' ? 'done' : 'sure');
                  }}
                >
                  {wipe === 'sure' ? t.resetSure : t.reset}
                </button>
              </div>
            </section>

            <Path t={t} saved={saved} known={known} target={target} selected={stage} onSelect={props.onStage} />
          </>
        )}
        <p role="status" className="quiet wiped">{wipe === 'done' && !saved.played ? t.resetDone : ''}</p>

        <Outside placement="home" />
      </div>

      <div className="action-bar">
        <p className="notice">{t.notice}</p>
        {adult ? (
          <button type="button" className="primary" disabled={!props.open} onClick={props.onPlay}>
            {props.open ? t.start(stage) : t.locked(gateOf(stage) ?? 1)}
          </button>
        ) : (
          <>
            <button type="button" className="primary" onClick={first.run}>{first.label}</button>
            <button type="button" className="secondary" onClick={second.run}>{second.label}</button>
          </>
        )}
      </div>

      {picking && (
        <LangPicker
          t={t}
          title={picking === 'known' ? t.iSpeak : t.teachMe}
          value={picking === 'known' ? known : target}
          saved={picking === 'target' ? saved : undefined}
          onPick={(lang) => {
            (picking === 'known' ? props.onKnown : props.onTarget)(lang);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </main>
  );
}

/** One big flag with the language's own name. A tap opens the grid of twelve. */
function LangButton({ label, lang, onClick }: { label: string; lang: Lang; onClick: () => void }) {
  return (
    <button type="button" className="lang-button" aria-haspopup="dialog" onClick={onClick}>
      <span className="lang-label">{label}</span>
      <Flag lang={lang} />
      <strong lang={HTML_LANG[lang]}>{ENDONYM[lang]}</strong>
    </button>
  );
}
