import { FLAG } from '../brand/flags.ts';
import { PERFECT } from '../data/praise.ts';
import { ENDONYM, upper, type Lang } from '../i18n/lang.ts';
import { STRINGS } from '../i18n/strings.ts';
import { CHALLENGE } from '../links.ts';
import { flagsOf, outcomeOf, type Result } from './text.ts';

export interface Stamp {
  readonly text: string;
  readonly y: number;
  readonly max: number;
}

export interface FlagSpot {
  readonly lang: Lang;
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface Strike {
  readonly text: string;
  readonly good: boolean;
  readonly lang: Lang;
}

/** Everything struck on a badge. The reward screen and the picture to post draw the same one. */
export interface Badge {
  readonly stamps: readonly Stamp[];
  readonly flags: readonly FlagSpot[];
  readonly strike: Strike | null;
  readonly polished: boolean;
}

/** Where the second strike lands on a tall tag. */
export const STRIKE = { top: 198, height: 30, baseline: 221 } as const;

/** The stamped area of a tall tag. */
export const ROOM = { left: 20, width: 160, bottom: 230 } as const;
const FLAG_GAP = 5;

/**
 * The flags sit at the foot of the badge: one row up to six, two rows beyond.
 * `tight`: a second strike takes the foot, so the flags shrink to leave the score its size.
 */
export function flagSpots(langs: readonly Lang[], bottom: number, tight = false): { spots: FlagSpot[]; top: number } {
  if (langs.length === 0) return { spots: [], top: bottom };
  const rows = langs.length > (tight ? 7 : 6) ? 2 : 1;
  const perRow = Math.ceil(langs.length / rows);
  const widest = tight ? (rows === 1 ? 30 : 20) : (rows === 1 ? 36 : 24);
  const width = Math.min(widest, (ROOM.width - FLAG_GAP * (perRow - 1)) / perRow);
  const height = (width * FLAG.height) / FLAG.width;
  const top = bottom - rows * height - (rows - 1) * FLAG_GAP;
  const spots = langs.map((lang, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, langs.length - row * perRow);
    const left = ROOM.left + (ROOM.width - inRow * width - (inRow - 1) * FLAG_GAP) / 2;
    return { lang, width, x: left + (i - row * perRow) * (width + FLAG_GAP), y: top + row * (height + FLAG_GAP) };
  });
  return { spots, top };
}

/** The second strike: the duel verdict, or praise for a perfect level. */
function strikeOf(result: Result): Strike | null {
  if (result.kind === 'round') return result.score === 7 ? { text: PERFECT[result.target], good: true, lang: result.target } : null;
  const verdict = outcomeOf(result);
  // Falling behind strikes nothing: the badge keeps the score, and nothing else.
  return verdict && verdict !== 'lost' ? { text: STRINGS[result.known].z.stamp[verdict], good: verdict === 'won', lang: result.known } : null;
}

/** A level's badge is headed by its language, under the pup's name when there is one. */
function levelHead(name: string, known: Lang, target: Lang): Stamp[] {
  const title = upper(ENDONYM[target], target);
  return name
    ? [{ text: upper(name, known), y: 78, max: 30 }, { text: title, y: 102, max: 20 }]
    : [{ text: title, y: 100, max: 40 }];
}

/** The challenge's badge spells its whole name: it is the one that gets shared. */
function challengeHead(name: string, known: Lang): Stamp[] {
  const title = upper(CHALLENGE, 'en');
  const [first = title, second = ''] = title.split(' ');
  return name
    ? [{ text: upper(name, known), y: 76, max: 28 }, { text: title, y: 100, max: 20 }]
    : [{ text: first, y: 82, max: 36 }, { text: second, y: 102, max: 18 }];
}

/**
 * A badge reads top to bottom: the pup's name, what was played, the score, the flags of the languages spoken.
 * `spoken`: languages the player barks in.
 */
export function badgeOf(result: Result, name: string, spoken: readonly Lang[]): Badge {
  const strike = strikeOf(result);
  const { spots, top } = flagSpots(flagsOf(result, spoken), strike ? STRIKE.top - 6 : ROOM.bottom, strike !== null);
  const score = result.kind === 'barks' ? String(result.pairs) : `${result.score}/7`;
  const head = result.kind === 'barks' ? challengeHead(name, result.known) : levelHead(name, result.known, result.target);
  // The score takes what is left between the heading and the flags.
  const baseline = top - (strike ? 9 : 12);
  const size = Math.floor((baseline - 110) / 0.72);
  return {
    stamps: [...head, { text: score, y: baseline, max: Math.min(112, size) }],
    flags: spots,
    strike,
    polished: result.kind === 'round' && result.score === 7,
  };
}
