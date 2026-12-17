import { MAX_PAIRS, cleanName } from '../game/storage.ts';
import { LANGS, type Lang } from '../i18n/lang.ts';
import { SITE_URL } from '../links.ts';

/** What a duel link carries: the score to beat, the languages it mixed, and the name the sender chose to show. */
export interface Challenge {
  readonly langs: readonly Lang[];
  readonly pairs: number;
  /** Empty when the sender gave none. */
  readonly name: string;
}

export type Verdict = 'won' | 'tied' | 'lost';

/** One static page serves every duel: the numbers travel in the query. */
export const CHALLENGE_PAGE = '/c/';

/** A link names three languages at most: it stays short, and a newcomer is not thrown into eleven at once. */
export const LINK_LANGS = 3;

export const challengePath = ({ pairs, langs, name }: Challenge): string =>
  `${CHALLENGE_PAGE}?s=${pairs}&l=${langs.slice(0, LINK_LANGS).join('.')}${name ? `&n=${encodeURIComponent(name).replace(/%20/g, '+')}` : ''}`;
export const challengeUrl = (challenge: Challenge) => `${SITE_URL}${challengePath(challenge)}`;

export function parseChallenge(pathname: string, search = ''): Challenge | null {
  if (!/^\/c(?:\/(?:index\.html)?)?$/.test(pathname)) return null;
  const query = new URLSearchParams(search);
  const raw = query.get('s');
  if (raw === null || !/^\d{1,4}$/.test(raw) || Number(raw) > MAX_PAIRS) return null;
  const named = (query.get('l') ?? '').split('.');
  const langs = LANGS.filter((lang) => named.includes(lang));
  return langs.length === 0 ? null : { langs, pairs: Number(raw), name: cleanName(query.get('n') ?? '').trim() };
}

export function verdictOf(mine: number, theirs: number): Verdict {
  if (mine === theirs) return 'tied';
  return mine > theirs ? 'won' : 'lost';
}
