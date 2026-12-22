import { useEffect, useRef, useState } from 'react';
import { TAG_WIDE } from '../brand/tag.ts';
import { DECKS, type DeckId, type Stage } from '../data/vocab.ts';
import { cleared, gateOf, isOpen, nextUp, started, type Saved } from '../game/storage.ts';
import { Gift } from './Gift.tsx';
import { ENDONYM, HTML_LANG, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { GAME_NAME, GAME_STAMP } from '../links.ts';
import type { Challenge } from '../share/challenge.ts';
import { BrandLabel } from './Brand.tsx';
import { ChallengeCard } from './ChallengeCard.tsx';
import { Flag } from './Flags.tsx';
import { SwapIcon } from './Icons.tsx';
import { LangPicker } from './LangPicker.tsx';
import { Outside } from './Outside.tsx';
import { Path } from './Path.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PokeableTag } from './Tag.tsx';
import { Mascot } from './Mascot.tsx';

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
  /** This launch followed a duel link: the challenge comes first. */
  readonly invited: boolean;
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

/**
 * Two blocks, one of them lit: the level picked in the language being learned, or the barks challenge.
 * The lit one is what the main button starts.
 */
export function Start(props: Props) {
  const { t, known, target, stage, saved, adult, duel, focusOnMount } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const [wipe, setWipe] = useState<'idle' | 'sure' | 'done'>('idle');
  const [picking, setPicking] = useState<'known' | 'target' | null>(null);

  useEffect(() => {
    if (focusOnMount) heading.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  // While the challenge is what is picked, the course still says where it stands: the next level to earn, or the last.
  const upNext = nextUp(saved, target);
  const level: DeckId = stage !== 'barks' ? stage : upNext !== 'barks' ? upNext : DECKS[DECKS.length - 1]!;
  // The tags carry the numbers, the scores and the padlocks. Words come only for a padlocked level: what opens it.
  const shut = !isOpen(saved, known, target, level);
  // Five levels done in any language: the reward stays within reach.
  const treat = started(saved).some((lang) => cleared(saved, lang) === DECKS.length);

  const course = (
    <section key="course" className={`course ${stage === 'barks' ? '' : 'is-live'}`}>
      <div className="langs">
        <LangButton label={t.iSpeak} lang={known} onClick={() => setPicking('known')} />
        <button type="button" className="icon-button swap" aria-label={t.swap} onClick={props.onSwap}><SwapIcon /></button>
        <LangButton label={t.teachMe} lang={target} onClick={() => setPicking('target')} />
      </div>
      {/* Said to a screen reader by the levels themselves, just below. */}
      <p className="now" aria-hidden="true">
        <strong>{t.stage(level)}</strong>
        {shut && <span>{t.locked(gateOf(level) ?? 1)}</span>}
      </p>
      <Path t={t} saved={saved} known={known} target={target} selected={stage} onSelect={props.onStage} />
    </section>
  );
  const card = (
    <ChallengeCard
      key="barks"
      t={t}
      open={props.barksOpen}
      best={saved.barks?.pairs}
      langs={props.barksLangs}
      duel={duel}
      picked={stage === 'barks' && props.barksOpen}
      direct={adult}
      onPick={props.onBarks}
    />
  );

  return (
    <main className={`view start ${saved.played ? 'is-back' : ''}`}>
      <div className="start-body">
        <div className="start-top">
          {adult && <SoundToggle on={saved.sound} label={t.sound} onToggle={props.onSound} />}
        </div>

        <div className="hero">
          <div className="lockup">
            <BrandLabel placement="home" />
            <h1 ref={heading} tabIndex={-1}>
              <div className="start-tag-wrap">
                <PokeableTag
                  className="tag-start"
                  label={GAME_NAME}
                  geometry={TAG_WIDE}
                  stamps={[{ text: GAME_STAMP, y: 122, max: 60 }]}
                  tilt={-5}
                  onPoke={props.onPoke}
                />
                <Mascot pose="hi" className="mascot-start" animate="wave" />
              </div>
            </h1>
          </div>
          {/* A first visit gets the motto. After that the screen goes straight to the point. */}
          {!saved.played && <p className="tagline">{t.tagline}</p>}
        </div>

        {/* The two things to play, side by side in meaning: one of them is lit. */}
        <div className="plays">{props.invited ? [card, course] : [course, card]}</div>

        <div className="foot">
          {/* Once in, like everything that is the player's own. */}
          {treat && adult && <Gift t={t} placement="home" />}
          <Outside placement="home" />
          {/* The way to wipe what is kept: once in, so the way in stays short. */}
          {saved.played && adult && (
            <button
              type="button"
              className="text-button wipe"
              onClick={() => {
                if (wipe === 'sure') props.onReset();
                setWipe(wipe === 'sure' ? 'done' : 'sure');
              }}
            >
              {wipe === 'sure' ? t.resetSure : t.reset}
            </button>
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
            {/* With sound is always the main one, whatever was taken last time. */}
            <button type="button" className="primary" onClick={() => props.onEnter(true)}>{t.enterSound}</button>
            <button type="button" className="secondary" onClick={() => props.onEnter(false)}>{t.enterMuted}</button>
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

/** A flag with the language's own name. A tap opens the grid of twelve, where each language shows how far it has got. */
function LangButton({ label, lang, onClick }: { label: string; lang: Lang; onClick: () => void }) {
  return (
    <button type="button" className="lang-button" aria-haspopup="dialog" onClick={onClick}>
      <span className="lang-label">{label}</span>
      <Flag lang={lang} />
      <strong lang={HTML_LANG[lang]}>{ENDONYM[lang]}</strong>
    </button>
  );
}
