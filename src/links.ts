export const GAME_NAME = 'Good Boys Club Academy';
/** Stamped next to the Good Boys Club logo, which already says the rest. */
export const GAME_STAMP = 'ACADEMY';
export const GAME_SHORT = 'GBC Academy';
/** What gets shared, the picture and the post, carries the club's name alone. */
export const SHARE_NAME = 'Good Boys Club';
/** The one score there is to show off, and the name it is shared under. Same words in every language. */
export const CHALLENGE = 'barks challenge';
/** What a shared score asks whoever sees its preview, on two lines. Same words in every language. */
export const DARE = ['are you a', 'good boy?'] as const;

/** Public address. Share text and duel links always point here. */
export const SITE_HOST = 'barks.goodboys.club';
export const SITE_URL = `https://${SITE_HOST}`;

/**
 * The same address over https, when the game's own address was opened over plain http; otherwise null.
 * Without https a browser gives the game no offline copy, no install and no copy button. A local run stays as it is.
 */
export const overHttps = (address: string): string | null => {
  const url = new URL(address);
  if (url.protocol !== 'http:' || url.hostname !== SITE_HOST) return null;
  url.protocol = 'https:';
  return url.href;
};

/** Where in the game a link out was shown. */
export type Placement = 'home' | 'reward' | 'barks';

const tagged = (base: string, placement: Placement | `gift_${Placement}`) =>
  `${base}?utm_source=barks&utm_medium=referral&utm_campaign=barks&utm_content=${placement}`;

/** Same labels and destinations in every language. */
export const profileLink = (placement: Placement) =>
  ({ label: 'Create Kinkverse profile', href: tagged('https://kinkverse.org/', placement) }) as const;
export const boutiqueLink = (placement: Placement) =>
  ({ label: 'Good Boys Club boutique', href: tagged('https://goodboys.club/', placement) }) as const;

/** The treat for finishing a language: one code for the boutique, the same for everyone. It is no secret. */
export const GIFT = { code: 'BARKS15', off: '−15%', product: 'QR Padlock + Heavy Chain' } as const;
export const giftLink = (placement: Placement) =>
  tagged('https://boutique.goodboys.club/products/bundle-qr-padlock-heavy-chain', `gift_${placement}`);
