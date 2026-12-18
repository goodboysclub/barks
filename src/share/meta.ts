import { STRINGS } from '../i18n/strings.ts';
import { CHALLENGE, DARE, SHARE_NAME, SITE_URL } from '../links.ts';
import { CHALLENGE_PAGE, PREVIEW_DRAWING, PREVIEW_FALLBACK, challengeUrl, previewPath, type Challenge } from './challenge.ts';
import { PREVIEW, beatLine } from './preview.ts';

/** The part of the page that says how a link looks where it is posted. */
const BLOCK = /<!-- share:start -->[\s\S]*<!-- share:end -->/;

const attribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * How a duel link looks where it is posted. A shared score reads the same in the post, on the card and here: the club, then the challenge.
 * `challenge`: what the link carries, where something can draw the sender's own badge. Without it, the picture is the same for every link.
 */
export function shareTags(challenge: Challenge | null): readonly (readonly [kind: 'property' | 'name', key: string, value: string])[] {
  const en = STRINGS.en;
  const dare = DARE.join(' ');
  const worn = (challenge?.flags ?? challenge?.langs ?? []).length;
  const flags = worn === 1 ? 'one flag' : `${worn} flags`;
  // The name is not said here: the picture leaves off one its fonts cannot draw.
  const badge = challenge
    ? `A metal dog tag stamped ${CHALLENGE.toUpperCase()} and ${challenge.pairs}, with ${flags} on it`
    : `A metal dog tag stamped ${CHALLENGE.toUpperCase()}, with twelve flags on it`;
  return [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', SHARE_NAME],
    ['property', 'og:title', `${SHARE_NAME} · ${CHALLENGE}`],
    ['property', 'og:description', `${dare} ${beatLine(challenge, challenge?.name ?? '')} ${en.z.sub}`],
    ['property', 'og:url', challenge ? challengeUrl(challenge) : `${SITE_URL}${CHALLENGE_PAGE}`],
    ['property', 'og:image', `${SITE_URL}${challenge ? previewPath(challenge) : `${PREVIEW_FALLBACK}?v=${PREVIEW_DRAWING}`}`],
    ['property', 'og:image:width', String(PREVIEW.width)],
    ['property', 'og:image:height', String(PREVIEW.height)],
    ['property', 'og:image:alt', `${badge}. ${dare}`],
    ['name', 'twitter:card', 'summary_large_image'],
  ];
}

/**
 * The page behind a duel link, from the game's own page: same page, its share block rewritten.
 * Returns null when the page has no such block. The block's marks stay, so the result can be rewritten again for one link.
 */
export function sharePage(shell: string, challenge: Challenge | null): string | null {
  if (!BLOCK.test(shell)) return null;
  const tags = shareTags(challenge).map(([kind, key, value]) => `<meta ${kind}="${key}" content="${attribute(value)}" />`).join('\n    ');
  // A function, so that a "$" in a name is not read as a replacement pattern.
  return shell.replace(BLOCK, () => `<!-- share:start -->\n    ${tags}\n    <!-- share:end -->`);
}
