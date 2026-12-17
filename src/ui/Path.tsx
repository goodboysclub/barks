import { PADLOCK } from '../brand/logo.ts';
import { COLORS, TAG_MINI, plate, punched } from '../brand/tag.ts';
import { DECKS, type DeckId, type Stage } from '../data/vocab.ts';
import { bestOf, gateOf, isOpen, nextUp, type Saved } from '../game/storage.ts';
import type { Lang } from '../i18n/lang.ts';
import { levelOf, type Strings } from '../i18n/strings.ts';
import { scoreLine } from '../share/text.ts';

interface Props {
  readonly t: Strings;
  readonly saved: Saved;
  readonly known: Lang;
  readonly target: Lang;
  readonly selected: Stage;
  /** Levels that have just opened: their padlock pops off. */
  readonly opened?: readonly Stage[];
  /** Left out where the leash is only shown, not chosen from. */
  onSelect?(stage: Stage): void;
}

/** What a level shows under its name: the best run, or what it is waiting for. */
function noteOf(t: Strings, saved: Saved, known: Lang, target: Lang, stage: DeckId): string {
  if (!isOpen(saved, known, target, stage)) return t.locked(gateOf(stage) ?? 1);
  const best = bestOf(saved, target, stage);
  return best ? t.best(scoreLine(best)) : t.unplayed;
}

/** The five levels in a row, each one played, waiting, or padlocked. The challenge has its own card. */
export function Path({ t, saved, known, target, selected, opened = [], onSelect }: Props) {
  const next = nextUp(saved, target);
  return (
    <fieldset className="path" disabled={!onSelect}>
      <legend className="sr-only">{t.path}</legend>
      <div className="path-row">
        {DECKS.map((stage) => {
          const open = isOpen(saved, known, target, stage);
          const best = bestOf(saved, target, stage)?.score;
          const state = [open ? '' : 'is-locked', stage === next && open ? 'is-next' : ''].join(' ');
          return (
            <label key={stage} className={`stop ${state}`}>
              <input type="radio" name="stage" className="sr-only" checked={stage === selected} onChange={() => onSelect?.(stage)} />
              <StageTag stage={stage} best={best} locked={!open} />
              {!open && <img className="padlock" src={PADLOCK.url} alt="" width={PADLOCK.width} height={PADLOCK.height} />}
              {opened.includes(stage) && <img className="padlock is-popping" src={PADLOCK.url} alt="" width={PADLOCK.width} height={PADLOCK.height} />}
              <span className="sr-only">{t.level(stage)}, {noteOf(t, saved, known, target, stage)}</span>
            </label>
          );
        })}
      </div>
      {/* Empty while the challenge is what is picked: its card says the rest. */}
      <p className="path-name" aria-hidden="true">
        {selected !== 'barks' && (
          <>
            <strong>{t.level(selected)}</strong>
            {/* A level still to play says nothing more: its name is enough. */}
            {(bestOf(saved, target, selected) || !isOpen(saved, known, target, selected)) && <span>{noteOf(t, saved, known, target, selected)}</span>}
          </>
        )}
      </p>
    </fieldset>
  );
}

/**
 * Numbered until played, then stamped with the best result. Polished at seven out of seven.
 * A padlocked tag keeps its number small at the top: the padlock hangs under it.
 */
function StageTag({ stage, best, locked }: { stage: DeckId; best: number | undefined; locked: boolean }) {
  const struck = best !== undefined;
  const small = struck || locked;
  const perfect = best === 7;
  const ink = struck ? COLORS.page : COLORS.accent;
  const result = `${best}/7`;
  return (
    <svg viewBox="-3 -3 106 126" aria-hidden="true" className="mini-tag" opacity={locked ? 0.55 : 1}>
      {struck && <path d={punched(TAG_MINI)} fillRule="evenodd" fill={COLORS.metalEdge} transform="translate(0 5)" />}
      <path
        d={punched(TAG_MINI)}
        fillRule="evenodd"
        fill={perfect ? COLORS.metalBright : struck ? COLORS.metal : COLORS.recess}
        stroke={struck ? 'none' : COLORS.strapEdge}
        strokeWidth="2"
      />
      {perfect && <path d={plate(TAG_MINI, 7)} fill="none" stroke={COLORS.action} strokeWidth="4" />}
      <text x="50" y={small ? 62 : 88} textAnchor="middle" className="stamp" fontSize={small ? 32 : 58} fill={ink}>{levelOf(stage)}</text>
      {struck && <text x="50" y="102" textAnchor="middle" className="stamp" fontSize="42" fill={ink}>{result}</text>}
    </svg>
  );
}
