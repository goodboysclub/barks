export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function animate(el: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (!el || typeof el.animate !== 'function' || reducedMotion()) return;
  el.animate(frames, options);
}

const turn = (degrees: number[]): Keyframe[] => degrees.map((d) => ({ transform: `rotate(${d}deg)` }));

/** The tag swings once and settles at `rest` degrees. */
export function swing(el: Element | null, rest = 0, start = -16) {
  animate(el, turn([rest + start, rest - start * 0.6, rest + start * 0.35, rest - start * 0.15, rest]), {
    duration: 900, easing: 'ease-in-out',
  });
}

/** Two quick rattles for three clean answers in a row. */
export function rattle(el: Element | null) {
  animate(el, turn([0, -18, 14, 0]), { duration: 170, iterations: 2, easing: 'ease-out' });
}

export function buzz(pattern: number | number[]) {
  if (reducedMotion()) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not supported here.
  }
}
