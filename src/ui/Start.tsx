import { useEffect, useRef, useState } from 'react';
import { TAG_WIDE } from '../brand/tag.ts';
import { DECKS, type Stage } from '../data/vocab.ts';
import { cleared, gateOf, started, type Saved } from '../game/storage.ts';
import { Gift } from './Gift.tsx';
import { ENDONYM, HTML_LANG, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { GAME_NAME, GAME_STAMP } from '../links.ts';
import type { Challenge } from '../share/challenge.ts';
import { BrandLabel } from './Brand.tsx';
import { ChallengeCard } from './ChallengeCard.tsx';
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
  /** The barks challenge can be played: a first level is finished, or a duel link was followed. */
  readonly barksOpen: boolean;
  /** The languages the challenge mixes for this player. */
  readonly barksLangs: readonly Lang[];
  readonly saved: Saved;
  /** Confirmed for this launch. Until then nothing adult is shown and nothing makes a sound. */
  readonly adult: boolean;
  readonly duel: Challenge | null;
  readonly focusOnMount: boolean;
  onKnown(lang: Lang): void;
  onTarget(lang: Lang): void;
  onSwap(): void;
  onStage(stage: Stage): void;
  /** A tap on the challenge card: it starts it, or picks it while the 18+ tap is still to come. */
  onBarks(): void;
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

  // The languages in progress sit on one row that slides sideways: the one being learned is brought into view.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = row.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && chip) strip.scrollLeft = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
  }, [target]);

  const mine = started(saved);
  // Five levels done in any language: the reward stays within reach.
  const treat = mine.some((lang) => cleared(saved, lang) === DECKS.length);
  const withSound = { label: t.enterSound, run: () => props.onEnter(true) };
  const muted = { label: t.enterMuted, run: () => props.onEnter(false) };
  // The entry taken last time comes first.
  const [first, second] = saved.sound ? [withSound, muted] : [muted, withSound];

  return (
    <main className={`view start ${saved.played || duel ? 'is-compact' : ''}`}>
      <div className="start-body">
        <div className="start-top">
          {adult && <SoundToggle on={saved.sound} label={t.sound} onToggle={props.onSound} />}
        </div>

        <div className="hero">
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
          <p className="tagline">{t.tagline}</p>
          {duel ? (
            <p className="duel">{t.z.challenge(duel.name, duel.pairs)}</p>
          ) : (
            !saved.played && <p className="joke">{t.joke(target)}</p>
          )}
        </div>

        <div className="speak">
          <div className="langs">
            <LangButton label={t.iSpeak} lang={known} onClick={() => setPicking('known')} />
            <button type="button" className="icon-button swap" aria-label={t.swap} onClick={props.onSwap}><SwapIcon /></button>
            <LangButton label={t.teachMe} lang={target} onClick={() => setPicking('target')} />
          </div>
          {saved.played && (
            <div ref={row} className="mine" role="group" aria-label={t.yourLangs}>
              {mine.filter((lang) => lang !== known).map((lang) => (
                <button key={lang} type="button" className="mine-lang" aria-pressed={lang === target} onClick={() => props.onTarget(lang)}>
                  <Flag lang={lang} />
                  <span className="sr-only" lang={HTML_LANG[lang]}>{ENDONYM[lang]}, </span>
                  <span aria-hidden="true">{cleared(saved, lang)}/{DECKS.length}</span>
                  <span className="sr-only">{t.progressOf(cleared(saved, lang), DECKS.length)}</span>
                </button>
              ))}
              <button type="button" className="mine-lang mine-add" aria-label={t.addLang} onClick={() => setPicking('target')}><PlusIcon /></button>
            </div>
          )}
        </div>

        {saved.played && <Path t={t} saved={saved} known={known} target={target} selected={stage} onSelect={props.onStage} />}

        <ChallengeCard
          t={t}
          open={props.barksOpen}
          best={saved.barks?.pairs}
          langs={props.barksLangs}
          picked={stage === 'barks' && props.barksOpen}
          direct={adult}
          onPick={props.onBarks}
        />

        <div className="foot">
          {/* Once in, like everything that is the player's own. */}
          {treat && adult && <Gift t={t} placement="home" />}
          <Outside placement="home" />
          {/* What is kept, and the way to wipe it: once in, so the way in stays short. */}
          {saved.played && adult && (
            <p className="kept">
              {wipe !== 'done' && <span>{t.saved}</span>}
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  if (wipe === 'sure') props.onReset();
                  setWipe(wipe === 'sure' ? 'done' : 'sure');
                }}
              >
                {wipe === 'sure' ? t.resetSure : t.reset}
              </button>
            </p>
          )}
          <p role="status" className="quiet wiped">{wipe === 'done' && !saved.played ? t.resetDone : ''}</p>
        </div>
      </div>

      <div className="action-bar">
        {/* Once confirmed for this launch, the notice has done its job. */}
        {!adult && <p className="notice">{t.notice}</p>}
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
