import { useEffect, useRef } from 'react';
import { COLORS, TAG_MINI, punched } from '../brand/tag.ts';
import { isStreak, reviewsLeft, type RoundState } from '../game/round.ts';
import type { Strings } from '../i18n/strings.ts';
import { rattle } from './motion.ts';

const HOLE = { first: 17, gap: 23.5, y: 19 };

/** Seven holes, seven questions. Clean answers set a stud, the others leave a ring to polish. */
export function Strap({ state, t }: { state: RoundState; t: Strings }) {
  const tag = useRef<SVGGElement>(null);
  const streak = isStreak(state);
  useEffect(() => {
    if (streak) rattle(tag.current);
  }, [streak]);

  const done = state.marks.filter((mark) => mark !== null).length;
  const left = reviewsLeft(state);
  const reviewing = state.phase === 'review';
  return (
    <div
      className="strap"
      role="progressbar"
      aria-label={t.path}
      aria-valuemin={0}
      aria-valuemax={7}
      aria-valuenow={done}
      aria-valuetext={reviewing ? `${t.progress(done)}, ${t.reviewsLeft(left)}` : t.progress(done)}
    >
      <svg viewBox="0 0 222 56" aria-hidden="true">
        <path d="M2 7H180L190 13V25L180 31H2Z" fill={COLORS.strap} stroke={COLORS.strapEdge} />
        {state.marks.map((mark, i) => {
          const x = HOLE.first + i * HOLE.gap;
          const here = state.phase === 'main' ? i === state.position && mark === null : i === state.queue[state.position] && state.status === 'answering';
          const solid = mark === 'clean' || state.polished[i];
          return (
            <g key={i} transform={`translate(${x} ${HOLE.y})`}>
              <circle r="7.5" fill={COLORS.recess} stroke={here ? COLORS.accent : COLORS.strapEdge} strokeWidth={here ? 2 : 1} />
              {solid ? (
                <g className="stud" key="stud">
                  <circle r="7.5" fill={COLORS.metal} />
                  <circle r="3.6" fill={COLORS.metalBright} />
                </g>
              ) : mark !== null ? (
                <circle className="stud" key="ring" r="5.6" fill="none" stroke={COLORS.amber} strokeWidth="3" />
              ) : null}
            </g>
          );
        })}
        <circle cx="199" cy="19" r="8" fill="none" stroke={COLORS.metalEdge} strokeWidth="2.4" />
        <g transform="translate(184 18)">
          <g ref={tag} className="strap-tag">
            <path d={punched(TAG_MINI)} fillRule="evenodd" transform="scale(.3)" fill={COLORS.metal} />
            {reviewing && <text x="15" y="29" textAnchor="middle" className="stamp" fontSize="19" fill={COLORS.page}>{left}</text>}
          </g>
        </g>
      </svg>
    </div>
  );
}
