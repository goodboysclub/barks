import { MAX_PAIRS, cleanName } from '../game/storage.ts';
import { LANGS, type Lang } from '../i18n/lang.ts';
import { SITE_URL } from '../links.ts';

/** What a duel link carries: the score to beat, the languages it mixed, and the name the sender chose to show. */
export interface Challenge {
  readonly langs: readonly Lang[];
  readonly pairs: number;
  /** Empty when the sender gave none. */
  readonly name: string;
  /** Every flag on the sender's badge, when it wears more than the link's languages. Only the link's picture shows them. */
  readonly flags?: readonly Lang[];
}

export type Verdict = 'won' | 'tied' | 'lost';

/** One static page serves every duel: the numbers travel in the query. */
export const CHALLENGE_PAGE = '/c/';

/** A link names three languages at most: it stays short, and a newcomer is not thrown into eleven at once. */
export const LINK_LANGS = 3;

function queryOf({ pairs, langs, name, flags = [] }: Challenge): string {
  const board = langs.slice(0, LINK_LANGS);
  const more = flags.filter((lang) => !board.includes(lang));
  return `?s=${pairs}&l=${board.join('.')}${name ? `&n=${encodeURIComponent(name).replace(/%20/g, '+')}` : ''}${more.length > 0 ? `&f=${more.join('.')}` : ''}`;
}

export const challengePath = (challenge: Challenge): string => `${CHALLENGE_PAGE}${queryOf(challenge)}`;
export const challengeUrl = (challenge: Challenge) => `${SITE_URL}${challengePath(challenge)}`;

/**
 * The picture a duel link shows where it is posted: the sender's own badge, drawn on request from what the link carries.
 * The number changes when the drawing does, so a place that kept the old picture asks for the new one.
 */
export const PREVIEW_PICTURE = '/og/c.png';
/** The same picture without anybody's badge: what every duel link shows where the site is served as plain files. */
export const PREVIEW_FALLBACK = '/og/barks.png';
export const PREVIEW_DRAWING = 1;
export const previewPath = (challenge: Challenge): string => `${PREVIEW_PICTURE}${queryOf(challenge)}&v=${PREVIEW_DRAWING}`;

function fromQuery(search: string): Challenge | null {
  const query = new URLSearchParams(search);
  const raw = query.get('s');
  if (raw === null || !/^\d{1,4}$/.test(raw) || Number(raw) > MAX_PAIRS) return null;
  const listed = (key: string) => {
    const named = (query.get(key) ?? '').split('.');
    return LANGS.filter((lang) => named.includes(lang));
  };
  const langs = listed('l');
  if (langs.length === 0) return null;
  const board = langs.slice(0, LINK_LANGS);
  const more = listed('f').filter((lang) => !board.includes(lang));
  return {
    langs, pairs: Number(raw), name: cleanName(query.get('n') ?? '').trim(),
    ...(more.length > 0 && { flags: LANGS.filter((lang) => board.includes(lang) || more.includes(lang)) }),
  };
}

export function parseChallenge(pathname: string, search = ''): Challenge | null {
  return /^\/c(?:\/(?:index\.html)?)?$/.test(pathname) ? fromQuery(search) : null;
}

/**
 * What a preview picture is asked to draw, or null when the address is not one.
 * As a link writes it: three languages at most, so one link has one picture.
 */
export function parsePreview(pathname: string, search = ''): Challenge | null {
  const asked = pathname === PREVIEW_PICTURE ? fromQuery(search) : null;
  return asked && { ...asked, langs: asked.langs.slice(0, LINK_LANGS) };
}

export function verdictOf(mine: number, theirs: number): Verdict {
  if (mine === theirs) return 'tied';
  return mine > theirs ? 'won' : 'lost';
}
