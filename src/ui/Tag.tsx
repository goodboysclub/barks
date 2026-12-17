import { Fragment, useId, useRef } from 'react';
import { COLORS, fitStamp, plate, punched, ring, type TagGeometry } from '../brand/tag.ts';
import { FLAG, FLAGS } from '../brand/flags.ts';
import { HTML_LANG } from '../i18n/lang.ts';
import { STRIKE, type FlagSpot, type Stamp, type Strike } from '../share/badge.ts';
import { swing } from './motion.ts';

interface TagProps {
  readonly geometry: TagGeometry;
  readonly stamps: readonly Stamp[];
  /** Flags struck on the plate. Whoever shows them also names the languages in text. */
  readonly flags?: readonly FlagSpot[];
  readonly strike?: Strike | null;
  readonly polished?: boolean;
}

/** Decorative drawing. The words are repeated as real text by whoever uses it. */
export function TagDrawing({ geometry, stamps, flags = [], strike, polished = false }: TagProps) {
  const id = useId();
  const loop = ring(geometry);
  const { width, height, hole } = geometry;
  const top = loop.cy - loop.radius - 4;
  const room = width - 40;
  return (
    <svg viewBox={`-4 ${top} ${width + 8} ${height + 8 - top}`} aria-hidden="true" className="tag-drawing">
      <path d={loop.loop} fill="none" stroke={COLORS.metalEdge} strokeWidth="5" />
      <path d={punched(geometry)} fillRule="evenodd" fill={COLORS.metalEdge} transform="translate(0 5)" />
      <path d={punched(geometry)} fillRule="evenodd" fill={polished ? COLORS.metalBright : COLORS.metal} />
      <path d={plate(geometry, 8)} fill="none" stroke={COLORS.metalEdge} strokeWidth="1.4" />
      <path d={loop.front} fill="none" stroke={COLORS.metalEdge} strokeWidth="5" />
      <g className="stamp" textAnchor="middle">
        {stamps.map(({ text, y, max }) => (
          // The highlight is a clone, so the word exists once for voice control.
          <Fragment key={y}>
            <use href={`#${id}${y}`} y="1.2" fill="#FFFFFF" />
            <g fill={COLORS.page}>
              <text id={`${id}${y}`} x={hole.x} y={y} fontSize={fitStamp(text, max, room)}>{text}</text>
            </g>{' '}
          </Fragment>
        ))}
        {flags.map(({ lang, x, y, width }) => (
          <svg key={lang} x={x} y={y} width={width} height={(width * FLAG.height) / FLAG.width} viewBox={`0 0 ${FLAG.width} ${FLAG.height}`}>
            {FLAGS[lang].map((shape, i) => (
              <path key={i} d={shape.d} fill={shape.fill ?? 'none'} stroke={shape.stroke} strokeWidth={shape.width} />
            ))}
            <rect width={FLAG.width} height={FLAG.height} fill="none" stroke={COLORS.metalEdge} strokeWidth="3" />
          </svg>
        ))}
        {strike && (
          <>
            <rect x="20" y={STRIKE.top} width={width - 40} height={STRIKE.height} fill={COLORS.page} />
            <text x={hole.x} y={STRIKE.baseline} lang={HTML_LANG[strike.lang]} fontSize={fitStamp(strike.text, 23, room - 10)} fill={strike.good ? COLORS.success : COLORS.ink}>
              {strike.text}
            </text>
          </>
        )}
      </g>
    </svg>
  );
}

interface PokeProps extends TagProps {
  readonly label: string;
  readonly tilt?: number;
  readonly onPoke: () => void;
  readonly className?: string;
  readonly swingOnMount?: boolean;
}

/** The tag is a toy: tap it and it swings. */
export function PokeableTag({ label, tilt = 0, onPoke, className = '', swingOnMount = false, ...tag }: PokeProps) {
  const body = useRef<HTMLSpanElement | null>(null);
  const { geometry } = tag;
  const loop = ring(geometry);
  const top = loop.cy - loop.radius - 4;
  const pivot = ((geometry.hole.y - top) / (geometry.height + 8 - top)) * 100;
  return (
    <button
      type="button"
      className={`tag ${className}`}
      aria-label={label}
      onClick={() => {
        swing(body.current, tilt);
        onPoke();
      }}
    >
      <span
        ref={(el) => {
          if (el && !body.current && swingOnMount) swing(el, tilt, -22);
          body.current = el;
        }}
        className="tag-body"
        style={{ transform: `rotate(${tilt}deg)`, transformOrigin: `50% ${pivot}%` }}
      >
        <TagDrawing {...tag} />
      </span>
    </button>
  );
}
