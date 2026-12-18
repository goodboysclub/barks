import { FLAG_EMOJI } from '../brand/flags.ts';
import type { DeckId } from '../data/vocab.ts';
import { clock } from '../game/stopwatch.ts';
import type { Best } from '../game/storage.ts';
import { LANGS, lead, type Lang } from '../i18n/lang.ts';
import { STRINGS } from '../i18n/strings.ts';
import { CHALLENGE, SHARE_NAME } from '../links.ts';
import { challengeUrl, verdictOf, type Verdict } from './challenge.ts';

/** A level just finished. Shown on its reward, never posted. */
export interface RoundResult {
  readonly kind: 'round';
  readonly known: Lang;
  readonly target: Lang;
  readonly deck: DeckId;
  readonly score: number;
  /** Time spent answering the seven questions. */
  readonly seconds: number;
}

/** A barks run: the one result there is to show off. */
export interface BarksResult {
  readonly kind: 'barks';
  readonly known: Lang;
  /** The languages the board mixed: their flags go on the badge. */
  readonly langs: readonly Lang[];
  readonly pairs: number;
  /** Pairs to beat, when played from a duel link. */
  readonly rival: number | null;
  /** Who set them, when the link says so. */
  readonly rivalName?: string;
}

export type Result = RoundResult | BarksResult;

/** How the duel went, or null when nobody was challenged. */
export const outcomeOf = (result: BarksResult): Verdict | null => (result.rival === null ? null : verdictOf(result.pairs, result.rival));

/** The flags a badge wears: every language spoken, the ones just played included. */
export function flagsOf(result: Result, spoken: readonly Lang[]): Lang[] {
  const played = result.kind === 'barks' ? result.langs : [result.target];
  return LANGS.filter((lang) => spoken.includes(lang) || played.includes(lang));
}

/** "6/7 · 0:48" */
export const scoreLine = (run: Best): string => (run.seconds === null ? `${run.score}/7` : `${run.score}/7 · ${clock(run.seconds)}`);

/** What the player says about himself in the post. */
export function claimOf(result: BarksResult): string {
  const t = STRINGS[result.known].share;
  return outcomeOf(result) === 'won' ? t.zClaimWon(result.pairs, result.rival!) : t.zClaim(result.pairs);
}

export const dareOf = (result: BarksResult): string => STRINGS[result.known].share.zDare;

/**
 * `name`: what the player chose to be called. It travels in the link, so whoever opens it sees who to beat.
 * The flags of the badge travel too, so the link's picture shows the same badge.
 */
export function postText(result: BarksResult, spoken: readonly Lang[], name = ''): string {
  return [
    `${SHARE_NAME} · ${CHALLENGE} · ${result.pairs}`,
    flagsOf(result, spoken).map((lang) => FLAG_EMOJI[lang]).join(''),
    lead(claimOf(result), dareOf(result), result.known),
    challengeUrl({ pairs: result.pairs, langs: result.langs, name, flags: flagsOf(result, spoken) }),
  ].join('\n');
}

export function xComposerUrl(text: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
}
