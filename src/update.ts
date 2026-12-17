/**
 * What an open page does once a newer version has taken it over:
 * - `entry`: reload where the player came in, so a duel link keeps its duel;
 * - `home`: reload on the home address;
 * - `null`: nothing yet.
 */
export type Refresh = 'entry' | 'home' | null;

export interface Moment {
  /** A newer worker took over a page that an older one was serving. Never true on a first visit. */
  readonly replaced: boolean;
  /** The 18+ tap is given for this launch. */
  readonly adult: boolean;
  /** The app is in the background. */
  readonly hidden: boolean;
  /** Anywhere but on the home screen: a level, the challenge, a result. */
  readonly busy: boolean;
}

/**
 * At the 18+ door nothing is in progress: the page reloads at once.
 * Once in, it waits for the player to be on the home screen with the app in the background,
 * so that no run, no result and no open share sheet is ever lost.
 */
export function refreshFor({ replaced, adult, hidden, busy }: Moment): Refresh {
  if (!replaced) return null;
  if (!adult) return 'entry';
  return hidden && !busy ? 'home' : null;
}
