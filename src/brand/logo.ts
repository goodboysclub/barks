import logoUrl from './gbc/logo_inline.svg';
import padlockUrl from './gbc/padlock_green.svg';

/** The Good Boys Club artwork, used exactly as the boutique ships it. */
export const LOGO = { url: logoUrl, width: 247, height: 37, ink: '#0F0C0C', name: 'Good Boys Club' } as const;
export const PADLOCK = { url: padlockUrl, width: 26, height: 43 } as const;

let outlines: Promise<string[]> | null = null;

/** The logo's outlines, read from the file itself, for drawing it on the share card. */
export function logoOutlines(): Promise<string[]> {
  outlines ??= fetch(LOGO.url)
    .then((response) => (response.ok ? response.text() : Promise.reject(new Error('No logo'))))
    .then((svg) => Array.from(svg.matchAll(/\sd="([^"]+)"/g), (match) => match[1]!))
    .catch((error: unknown) => {
      outlines = null;
      throw error;
    });
  return outlines;
}
