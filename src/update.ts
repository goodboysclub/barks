/** The moment a page is in when a newer version might be shown. */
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
 * Whether an open page reloads itself to show the version that has just taken it over.
 * At the 18+ door nothing is in progress: at once.
 * Once in, only on the home screen with the app in the background,
 * so that no run, no result and no open share sheet is ever lost.
 */
export function refreshFor({ replaced, adult, hidden, busy }: Moment): boolean {
  if (!replaced) return false;
  return !adult || (hidden && !busy);
}

/**
 * Follows the workers that take the page, one call per takeover.
 * Says whether this one replaced an earlier worker: the first worker of a first visit replaces nothing.
 */
export function takeovers(controlled: boolean): () => boolean {
  let had = controlled;
  return () => {
    const replaced = had;
    had = true;
    return replaced;
  };
}
