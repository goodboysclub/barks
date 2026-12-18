import { CHALLENGE_PAGE, PREVIEW_FALLBACK, PREVIEW_PICTURE, parseChallenge, parsePreview, previewPath, type Challenge } from '../src/share/challenge.ts';
import { sharePage } from '../src/share/meta.ts';

export interface Env {
  /** The built game, as files. */
  readonly ASSETS: { fetch(request: Request | URL): Promise<Response> };
}

export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

export interface Kit {
  /** The sender's badge and the question, as a PNG. */
  draw(challenge: Challenge): Promise<Uint8Array<ArrayBuffer>>;
  /** Where a drawn picture is kept. */
  kept(): Pick<Cache, 'match' | 'put'>;
}

/**
 * What answers the two addresses the site cannot serve as plain files:
 *   /c/        the duel page, its share tags rewritten for that very link
 *   /og/c.png  the picture those tags point to, drawn from what the link carries
 * Anything else, and anything these two cannot make, is the file itself.
 */
export function handler({ draw, kept }: Kit) {
  /** One link, one picture: it is drawn once, then kept. */
  async function picture(url: URL, env: Env, context: Context): Promise<Response> {
    const plain = () => env.ASSETS.fetch(new URL(PREVIEW_FALLBACK, url));
    const challenge = parsePreview(url.pathname, url.search);
    if (!challenge) return plain();
    // Kept under the address the game itself writes, whatever else was added to the one asked for.
    const key = new Request(new URL(previewPath(challenge), url));
    const before = await kept().match(key);
    if (before) return before;
    try {
      const drawn = new Response(await draw(challenge), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' } });
      context.waitUntil(kept().put(key, drawn.clone()));
      return drawn;
    } catch (error) {
      console.error('picture not drawn', url.search, error);
      return plain();
    }
  }

  /** The duel page, saying in its share tags whose score this link carries. */
  async function duelPage(request: Request, url: URL, env: Env): Promise<Response> {
    const challenge = parseChallenge(url.pathname, url.search);
    if (!challenge) return env.ASSETS.fetch(request);
    const page = await env.ASSETS.fetch(new URL(CHALLENGE_PAGE, url));
    const rewritten = page.ok ? sharePage(await page.text(), challenge) : null;
    if (rewritten === null) return env.ASSETS.fetch(request);
    // Never kept: the page names the files of the current build.
    return new Response(rewritten, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  }

  return {
    async fetch(request: Request, env: Env, context: Context): Promise<Response> {
      const url = new URL(request.url);
      if (request.method === 'GET' || request.method === 'HEAD') {
        if (url.pathname === PREVIEW_PICTURE) return picture(url, env, context);
        if (url.pathname === CHALLENGE_PAGE) return duelPage(request, url, env);
      }
      return env.ASSETS.fetch(request);
    },
  };
}
