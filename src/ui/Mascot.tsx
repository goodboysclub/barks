import type { CSSProperties } from 'react';
// The SVGs are traced from the PNGs next to them; see scripts/make-mascot-svgs.mjs.
import happyCute from '../brand/mascot/happy-cute.svg';
import happyPuppy from '../brand/mascot/happy-puppy.svg';
import puppyHi from '../brand/mascot/puppy-hi.svg';

export type MascotPose = 'hi' | 'cute' | 'puppy';

const POSES: Record<MascotPose, string> = {
  hi: puppyHi,
  cute: happyCute,
  puppy: happyPuppy,
};

const ALT: Record<MascotPose, string> = {
  hi: 'Mascot waving',
  cute: 'Mascot looking happy',
  puppy: 'Mascot with a puppy',
};

interface Props {
  readonly pose: MascotPose;
  readonly className?: string;
  /** Animation variant. */
  readonly animate?: 'breathe' | 'bounce' | 'wave' | 'none';
  /** Extra inline styles. */
  readonly style?: CSSProperties;
  /** Alt text override. */
  readonly alt?: string;
}

/**
 * The project mascot, used as an accent in key moments.
 * Poses are hand-drawn illustrations preserved as-is, brought to life with CSS only.
 * The slot carries the placement and the hover transform; the drawing inside keeps
 * its own idle animation, so the two never fight each other.
 */
export function Mascot({ pose, className, animate = 'breathe', style, alt }: Props) {
  return (
    <span className={className ? `mascot ${className}` : 'mascot'} style={style}>
      <img
        src={POSES[pose]}
        alt={alt ?? ALT[pose]}
        className={animate === 'none' ? undefined : `mascot--${animate}`}
        draggable={false}
        loading="eager"
      />
    </span>
  );
}
