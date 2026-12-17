/** One dog tag for everything: interface, icons, share card, link previews. */
export const COLORS = {
  page: '#1B0E26',
  recess: '#150A1E',
  ink: '#F5F2F7',
  action: '#9B00FF',
  accent: '#DD9DF2',
  success: '#4AFF66',
  amber: '#FFB84D',
  metal: '#CFC6DA',
  metalBright: '#F5F2F7',
  metalEdge: '#7E7192',
  strap: '#3A2350',
  strapEdge: '#8A6AA6',
} as const;

export interface TagGeometry {
  readonly width: number;
  readonly height: number;
  readonly clip: number;
  /** Punched hole, also the centre everything swings around. */
  readonly hole: { readonly x: number; readonly y: number; readonly r: number };
}

export const TAG_TALL: TagGeometry = { width: 200, height: 250, clip: 28, hole: { x: 100, y: 34, r: 11 } };
export const TAG_WIDE: TagGeometry = { width: 250, height: 160, clip: 26, hole: { x: 125, y: 30, r: 10 } };
export const TAG_MINI: TagGeometry = { width: 100, height: 116, clip: 18, hole: { x: 50, y: 19, r: 7 } };

/** Plate outline with clipped corners, inset by `inset`. */
export function plate({ width, height, clip }: TagGeometry, inset = 0): string {
  const a = inset;
  const w = width - inset;
  const h = height - inset;
  const c = clip - inset * 0.4;
  return `M${a + c} ${a}H${w - c}L${w} ${a + c}V${h - c}L${w - c} ${h}H${a + c}L${a} ${h - c}V${a + c}Z`;
}

function circle({ x, y, r }: TagGeometry['hole']): string {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** Plate with the hole punched out (fill-rule evenodd). */
export function punched(tag: TagGeometry): string {
  return plate(tag) + circle(tag.hole);
}

/** Split ring: the full loop goes behind the plate, the left half comes back over its edge. */
export function ring(tag: TagGeometry): { loop: string; front: string; radius: number; cy: number } {
  const radius = tag.hole.r * 2;
  const { x, y } = tag.hole;
  const cy = y - radius;
  return {
    radius,
    cy,
    loop: circle({ x, y: cy, r: radius }),
    front: `M${x} ${y}A${radius} ${radius} 0 0 1 ${x} ${cy - radius}`,
  };
}

const WIDE = /[\u2E80-\u9FFF\u3040-\u30FF\uF900-\uFAFF\uFF00-\uFFEF]/;

/** Font size that keeps condensed bold text inside `room`. Chinese and Japanese signs take a full square. */
export function fitStamp(text: string, max: number, room: number): number {
  const units = Array.from(text).reduce((sum, sign) => sum + (WIDE.test(sign) ? 1 : 0.5), 0);
  return Math.min(max, Math.floor(room / Math.max(0.5, units)));
}
