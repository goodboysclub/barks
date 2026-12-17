import { PADLOCK } from '../brand/logo.ts';
import { COLORS, TAG_MINI, punched } from '../brand/tag.ts';
import { gateOf } from '../game/storage.ts';
import { ENDONYM, HTML_LANG, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { Flag } from './Flags.tsx';
import { ChevronIcon } from './Icons.tsx';

interface Props {
  readonly t: Strings;
  /** False until a first level is finished: the card then says what it is waiting for. */
  readonly open: boolean;
  /** Best run on this device, once there is one. */
  readonly best: number | undefined;
  /** The languages it mixes: every one the player barks in. Their flags show that they add up. */
  readonly langs: readonly Lang[];
  /** It is what the next tap on the main button starts. */
  readonly picked: boolean;
  /** Before the 18+ tap the card only picks, and a second tap unpicks; after it, a tap starts the challenge. */
  readonly direct: boolean;
  onPick(): void;
}

/** The barks challenge, always one tap away from the home screen. */
export function ChallengeCard({ t, open, best, langs, picked, direct, onPick }: Props) {
  const note = !open ? t.locked(gateOf('barks') ?? 1) : best === undefined ? t.z.sub : t.bestPairs(best);
  return (
    <button
      type="button"
      className={`challenge ${picked ? 'is-picked' : ''}`}
      // Still focusable when padlocked, so the reason can be read.
      aria-disabled={!open}
      aria-pressed={open && !direct ? picked : undefined}
      onClick={() => open && onPick()}
    >
      <span className="challenge-tag">
        <svg viewBox="-3 -3 106 126" aria-hidden="true" opacity={open ? 1 : 0.55}>
          {best !== undefined && <path d={punched(TAG_MINI)} fillRule="evenodd" fill={COLORS.metalEdge} transform="translate(0 5)" />}
          <path
            d={punched(TAG_MINI)}
            fillRule="evenodd"
            fill={best === undefined ? COLORS.recess : COLORS.metal}
            stroke={best === undefined ? COLORS.strapEdge : 'none'}
            strokeWidth="2"
          />
          {best !== undefined && (
            <text x="50" y="92" textAnchor="middle" className="stamp" fontSize={best > 99 ? 44 : 58} fill={COLORS.page}>{best}</text>
          )}
          {best === undefined && open && <path d="M38 52v38l32-19z" fill={COLORS.accent} />}
        </svg>
        {!open && <img className="padlock" src={PADLOCK.url} alt="" width={PADLOCK.width} height={PADLOCK.height} />}
      </span>
      <span className="challenge-text">
        <strong>{t.stage('barks')}</strong>
        {/* Read as one sentence: the name, then where it stands. */}
        <span className="sr-only">, </span>
        <span>{note}</span>
        {open && langs.length > 0 && (
          <span className="challenge-flags">
            {langs.map((lang) => (
              <span key={lang}><Flag lang={lang} /><span className="sr-only" lang={HTML_LANG[lang]}>, {ENDONYM[lang]}</span></span>
            ))}
          </span>
        )}
      </span>
      {open && <ChevronIcon />}
    </button>
  );
}
