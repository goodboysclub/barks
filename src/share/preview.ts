import { flagMarkup } from '../brand/flags.ts';
import { COLORS as C, TAG_TALL, fitStamp, plate, punched, ring } from '../brand/tag.ts';
import { LANGS, upper } from '../i18n/lang.ts';
import { CHALLENGE, DARE } from '../links.ts';
import { ROOM, STRIKE, badgeOf, flagSpots, type FlagSpot, type Strike } from './badge.ts';
import type { Challenge } from './challenge.ts';
import type { Outliner } from './outline.ts';

/** What draws a preview: text as outlines, and the Good Boys Club logo exactly as drawn. */
export interface Pen extends Outliner {
  logo(x: number, y: number, height: number): string;
}

export const PREVIEW = { width: 1200, height: 630 } as const;

/** The Good Boys Club logo, exactly as drawn. `art`: the markup of its file. */
export function logoFrom(art: string): Pen['logo'] {
  const inner = art.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return (x, y, height) => `<svg x="${x}" y="${y}" width="${(height * 247) / 37}" height="${height}" viewBox="0 0 247 37">${inner}</svg>`;
}
const LABEL = { top: 548, logo: 42, edge: 60 } as const;
const INK = '#0F0C0C';

export const svgOf = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

export interface TagStamp {
  readonly value: string;
  readonly size: number;
  readonly y: number;
}

export interface TagOptions {
  /** Where the punched hole goes: the tag swings around it. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly tilt?: number;
  readonly stamps: readonly TagStamp[];
  readonly flags?: readonly FlagSpot[];
  readonly strike?: Strike | null;
  readonly bright?: boolean;
}

/** The one dog tag, as SVG: icons and link previews are drawn from it. */
export function tagMarkup(pen: Pen, { x, y, scale, tilt = 0, stamps, flags = [], strike = null, bright = false }: TagOptions): string {
  const t = TAG_TALL;
  const loop = ring(t);
  const struck = strike
    ? `<rect x="${ROOM.left}" y="${STRIKE.top}" width="${ROOM.width}" height="${STRIKE.height}" fill="${C.page}"/>${pen.text(strike.text, {
      size: fitStamp(strike.text, 23, ROOM.width - 10), x: 100, y: STRIKE.baseline, fill: strike.good ? C.success : C.ink, anchor: 'middle', room: ROOM.width - 10,
    })}`
    : '';
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${scale}) translate(${-t.hole.x} ${-t.hole.y})">
    <path d="${loop.loop}" fill="none" stroke="${C.metalEdge}" stroke-width="5"/>
    <path d="${punched(t)}" fill-rule="evenodd" fill="${C.metalEdge}" transform="translate(0 5)"/>
    <path d="${punched(t)}" fill-rule="evenodd" fill="${bright ? C.metalBright : C.metal}"/>
    <path d="${plate(t, 8)}" fill="none" stroke="${C.metalEdge}" stroke-width="1.4"/>
    <path d="${loop.front}" fill="none" stroke="${C.metalEdge}" stroke-width="5"/>
    ${flags.map((spot) => `<rect x="${spot.x - 0.6}" y="${spot.y - 0.6}" width="${spot.width + 1.2}" height="${(spot.width * 2) / 3 + 1.2}" fill="${C.metalEdge}"/>${flagMarkup(spot.lang, spot.x, spot.y, spot.width)}`).join('')}
    ${stamps.map(({ value, size, y: line }) =>
    pen.text(value, { size, x: 100, y: line + 1.2, fill: '#FFFFFF', anchor: 'middle', room: ROOM.width })
      + pen.text(value, { size, x: 100, y: line, fill: C.page, anchor: 'middle', room: ROOM.width })).join('')}${struck}
  </g>`;
}

/**
 * The club's green label along the foot, logo to the right: X lays the link's title over the bottom left of the picture.
 * `stamp`: struck after the logo, as ACADEMY is.
 */
export function clubLabel(pen: Pen, stamp = ''): string {
  const right = PREVIEW.width - LABEL.edge;
  const logoWidth = (LABEL.logo * 247) / 37;
  const stampWidth = stamp ? pen.width(stamp, 'stamp', 50) + 18 : 0;
  return `<rect y="${LABEL.top}" width="${PREVIEW.width}" height="${PREVIEW.height - LABEL.top}" fill="${C.success}"/>
    ${pen.logo(right - stampWidth - logoWidth, LABEL.top + 20, LABEL.logo)}
    ${stamp ? pen.text(stamp, { size: 50, x: right, y: LABEL.top + 59, fill: INK, anchor: 'end' }) : ''}`;
}

/** The collar a shared badge hangs from, along the top edge. */
const COLLAR = 72;
const BADGE = { x: 262, scale: 1.66, tilt: -4 } as const;
const WORDS = { x: 512, room: 632 } as const;

/** A name the fonts cannot draw is left off the picture: the link still carries it. */
const drawable = (pen: Pen, name: string) => (name && pen.covers(name) && pen.covers(upper(name, 'en')) ? name : '');

/** What the last line asks for: the score to beat, and whose it is. */
export function beatLine(challenge: Challenge | null, name: string): string {
  if (!challenge) return 'beat my score.';
  return name ? `beat ${name}’s ${challenge.pairs}.` : `beat ${challenge.pairs}.`;
}

/**
 * The preview of a shared score: the sender's own badge, then the question, then the score to beat.
 * Without a challenge, the badge wears the challenge's name and the twelve flags.
 */
export function challengePreview(pen: Pen, challenge: Challenge | null): string {
  const name = challenge ? drawable(pen, challenge.name) : '';
  const hole = COLLAR + TAG_TALL.hole.y * BADGE.scale;
  let tag: string;
  if (challenge) {
    const badge = badgeOf({ kind: 'barks', known: 'en', langs: challenge.flags ?? challenge.langs, pairs: challenge.pairs, rival: null }, name, []);
    tag = tagMarkup(pen, {
      ...BADGE, y: hole, flags: badge.flags, strike: badge.strike, bright: badge.polished,
      stamps: badge.stamps.map(({ text, y, max }) => ({ value: text, y, size: fitStamp(text, max, ROOM.width) })),
    });
  } else {
    const [first = '', second = ''] = upper(CHALLENGE, 'en').split(' ');
    tag = tagMarkup(pen, {
      ...BADGE, y: hole, flags: flagSpots(LANGS, ROOM.bottom).spots, bright: true,
      stamps: [{ value: first, size: 60, y: 128 }, { value: second, size: 31, y: 160 }],
    });
  }
  const line = (value: string, size: number, y: number, fill: string) => pen.text(value, { font: 'stamp', size, y, fill, ...WORDS });
  return svgOf(PREVIEW.width, PREVIEW.height, `<rect width="${PREVIEW.width}" height="${PREVIEW.height}" fill="${C.page}"/>
    <rect y="4" width="${PREVIEW.width}" height="${COLLAR + 2}" fill="${C.recess}"/>
    <rect width="${PREVIEW.width}" height="${COLLAR}" fill="${C.strap}"/>
    <rect y="${COLLAR - 3}" width="${PREVIEW.width}" height="3" fill="${C.strapEdge}"/>
    ${clubLabel(pen)}
    ${tag}
    ${line(DARE[0], 100, 222, C.ink)}
    ${line(DARE[1], 176, 372, C.accent)}
    ${line(beatLine(challenge, name), 62, 478, C.ink)}`);
}
