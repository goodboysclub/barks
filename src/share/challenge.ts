import { MAX_PAIRS } from '../game/storage.ts';
import { LANGS, type Lang } from '../i18n/lang.ts';
import { SITE_URL } from '../links.ts';

/** What a duel link carries: the barks score to beat and the languages it mixed. Nothing about the sender. */
export interface Challenge {
  readonly langs: readonly Lang[];
  readonly pairs: number;
}

export type Verdict = 'won' | 'tied' | 'lost';

/** One static page serves every duel: the numbers travel in the query. */
export const CHALLENGE_PAGE = '/c/';

export const challengePath = ({ pairs, langs }: Challenge): string => `${CHALLENGE_PAGE}?s=${pairs}&l=${langs.join('.')}`;
export const challengeUrl = (challenge: Challenge) => `${SITE_URL}${challengePath(challenge)}`;

export function parseChallenge(pathname: string, search = ''): Challenge | null {
  if (!/^\/c(?:\/(?:index\.html)?)?$/.test(pathname)) return null;
  const query = new URLSearchParams(search);
  const raw = query.get('s');
  if (raw === null || !/^\d{1,4}$/.test(raw) || Number(raw) > MAX_PAIRS) return null;
  const named = (query.get('l') ?? '').split('.');
  const langs = LANGS.filter((lang) => named.includes(lang));
  return langs.length === 0 ? null : { langs, pairs: Number(raw) };
}

export function verdictOf(mine: number, theirs: number): Verdict {
  if (mine === theirs) return 'tied';
  return mine > theirs ? 'won' : 'lost';
}
