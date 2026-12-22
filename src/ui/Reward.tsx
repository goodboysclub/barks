import { useEffect, useId, useRef, useState } from 'react';
import { TAG_TALL } from '../brand/tag.ts';
import type { Stage } from '../data/vocab.ts';
import { clock } from '../game/stopwatch.ts';
import { NAME_MAX, cleanName } from '../game/storage.ts';
import { ENDONYM, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { badgeOf } from '../share/badge.ts';
import { outcomeOf, type Result } from '../share/text.ts';
import { BrandLabel } from './Brand.tsx';
import { Gift } from './Gift.tsx';
import { CheckIcon, CloseIcon } from './Icons.tsx';
import { Mascot } from './Mascot.tsx';
import { Outside } from './Outside.tsx';
import { SharePanel } from './SharePanel.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PokeableTag } from './Tag.tsx';

interface Props {
  readonly t: Strings;
  readonly result: Result;
  /** True when this run is the new record on this device. */
  readonly improved: boolean;
  /** What comes after: the next level, or another language once this one has nothing left to earn. */
  readonly next: { readonly stage: Stage; readonly target: Lang; readonly another: boolean } | null;
  /** Languages the player barks in: their flags are struck on the badge. */
  readonly spoken: readonly Lang[];
  /** As typed: it goes on the badge and in the link, trimmed. */
  readonly name: string;
  /** The five levels of this language are done: the treat is shown. */
  readonly gift: boolean;
  readonly sound: boolean;
  onSound(): void;
  onName(name: string): void;
  onPoke(): void;
  onExit(): void;
  onAgain(): void;
  onNext(): void;
  /** This level has just taken the padlock off the barks challenge. */
  readonly barksFresh: boolean;
  /** Straight into the barks challenge, the one score there is to share. */
  onBarks(): void;
}

export function Reward(props: Props) {
  const { t, result, spoken, next } = props;
  const name = props.name.trim();
  const [sharing, setSharing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { onExit } = props;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, []);

  useEffect(() => {
    if (sharing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, sharing]);

  const badge = badgeOf(result, name, spoken);
  const placement = result.kind === 'barks' ? 'barks' : 'reward';
  const title = result.kind === 'barks' ? t.stage('barks') : ENDONYM[result.target];
  const score = result.kind === 'barks' ? String(result.pairs) : `${result.score}/7`;
  const verdict = result.kind === 'barks' ? outcomeOf(result) : null;
  // One line says it all: the level's score and time, a duel won or tied, or the pairs matched.
  const line = result.kind === 'round' ? t.scoreIn(`${result.score}/7`, clock(result.seconds))
    : verdict && verdict !== 'lost' ? t.z.verdict[verdict] : t.z.done(result.pairs);
  // In a duel, the score that was to beat goes right under it.
  const versus = result.kind === 'barks' && verdict ? t.z.versus(result.rivalName ?? '', result.rival!) : null;

  const again = { label: t.again, run: props.onAgain, look: '' };
  const share = { label: t.showOff, run: () => setSharing(true), look: '' };
  const onward = next && { label: next.another ? t.nowIn(next.target) : t.nextLevel, run: props.onNext, look: '' };
  const barks = { label: props.barksFresh ? `${t.stage('barks')} · ${t.unlocked}` : t.stage('barks'), run: props.onBarks, look: 'is-challenge' };
  // The challenge is the one result with a card to share. A level leads on to the next, with the challenge one tap away;
  // once a language has no level left, the challenge comes first.
  // Behind in a duel, the rematch comes first.
  const order = result.kind === 'barks'
    ? verdict === 'lost' ? [again, share, onward] : [share, again, onward]
    : next && !next.another ? [onward, barks, again] : [barks, onward, again];
  const [first, second, third] = order.filter((action) => action !== null);

  return (
    <main className="view reward">
      <header className="top-bar">
        <button type="button" className="icon-button" aria-label={t.exit} onClick={onExit}><CloseIcon /></button>
        <BrandLabel placement={placement} />
        <SoundToggle on={props.sound} label={t.sound} onToggle={props.onSound} />
      </header>

      <div className="reward-badge">
        <div className="reward-tag-wrap">
          <Mascot pose="cute" className="mascot-reward" animate="none" />
          <PokeableTag
            className="tag-reward"
            // Read as it is stamped, then the flags by name.
            label={[name, title, score, badge.strike?.text, ...badge.flags.map((flag) => ENDONYM[flag.lang]).filter((lang) => lang !== title)].filter(Boolean).join(', ')}
            geometry={TAG_TALL}
            stamps={badge.stamps}
            flags={badge.flags}
            strike={badge.strike}
            polished={badge.polished}
            swingOnMount
            onPoke={props.onPoke}
          />
        </div>
      </div>

      <div className="verdict">
        <h1 ref={heading} tabIndex={-1}>{line}</h1>
        {versus && <p className="versus">{versus}</p>}
        {props.improved && <p className="badge is-new"><CheckIcon />{t.newBest}</p>}
      </div>

      {props.gift && result.kind === 'round' && (
        <div className="treat">
          <p>{t.gift.earned}</p>
          <Gift t={t} placement="reward" />
        </div>
      )}

      {/* Only the challenge is shared, so only the challenge asks who is playing. */}
      {result.kind === 'barks' && <NameField t={t} name={props.name} onName={props.onName} />}

      <div className="choices">
        {first && <button type="button" className="primary" onClick={first.run}>{first.label}</button>}
        {second && <button type="button" className={`secondary ${second.look}`} onClick={second.run}>{second.label}</button>}
        {third && <button type="button" className="text-button" onClick={third.run}>{third.label}</button>}
      </div>

      <Outside placement={placement} />

      {sharing && result.kind === 'barks' && <SharePanel t={t} result={result} name={name} spoken={spoken} onClose={() => setSharing(false)} />}
    </main>
  );
}

/** One field, saved as it is typed: the badge above wears the name at once, and the link carries it. */
function NameField({ t, name, onName }: { t: Strings; name: string; onName: (name: string) => void }) {
  const id = useId();
  return (
    <div className="name">
      <label className="sr-only" htmlFor={id}>{t.nameAsk}</label>
      <input
        id={id}
        placeholder={t.nameAsk}
        value={name}
        maxLength={NAME_MAX * 2}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(event) => onName(cleanName(event.target.value))}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' && event.key !== 'Enter') return;
          // Escape leaves the field, not the screen.
          event.preventDefault();
          event.currentTarget.blur();
        }}
      />
    </div>
  );
}
