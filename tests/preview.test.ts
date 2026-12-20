// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { pen } from '../scripts/svg.mjs';
import { SITE_URL } from '../src/links.ts';
import { challengePath, parseChallenge, parsePreview, previewPath, type Challenge } from '../src/share/challenge.ts';
import { sharePage, shareTags } from '../src/share/meta.ts';
import { PREVIEW, beatLine, challengePreview, type Pen } from '../src/share/preview.ts';
import { postText } from '../src/share/text.ts';
import { handler, type Env } from '../worker/handler.ts';

const rex: Challenge = { pairs: 43, langs: ['fr', 'de'], name: 'Rex' };
const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const tagOf = (page: string, key: string) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(page)?.[1];

/** The same pen, remembering every line it writes and where it puts the logo. */
function watched() {
  const lines: string[] = [];
  const logos: number[] = [];
  const watching: Pen = {
    ...pen,
    text: (value, options) => { lines.push(value); return pen.text(value, options); },
    logo: (x, y, height) => { logos.push(x); return pen.logo(x, y, height); },
  };
  return { pen: watching, lines, logos };
}

describe('the preview of a shared score', () => {
  it('asks the question, then names the score to beat and whose it is', () => {
    expect(beatLine(rex, 'Rex')).toBe('beat Rex’s 43.');
    expect(beatLine(rex, '')).toBe('beat 43.');
    expect(beatLine(null, '')).toBe('beat my score.');
  });

  it('shows the sender’s own badge: the name, the challenge, the pairs, the flags', () => {
    const { pen: watching, lines } = watched();
    const picture = challengePreview(watching, rex);
    expect(picture).toMatch(new RegExp(`^<svg [^>]*width="${PREVIEW.width}" height="${PREVIEW.height}"`));
    // Each stamp is struck twice, a light edge under the dark letter.
    expect([...new Set(lines)]).toEqual(['REX', 'BARKS CHALLENGE', '43', 'are you a', 'good boy?', 'beat Rex’s 43.']);
    // Another score is another picture.
    expect(challengePreview(pen, { ...rex, pairs: 44 })).not.toBe(picture);
    expect(challengePreview(pen, { ...rex, langs: ['fr'] })).not.toBe(picture);
  });

  it('shows the challenge’s name and the twelve flags when no link says whose badge it is', () => {
    const { pen: watching, lines } = watched();
    challengePreview(watching, null);
    expect([...new Set(lines)]).toEqual(['BARKS', 'CHALLENGE', 'are you a', 'good boy?', 'beat my score.']);
  });

  it('draws Greek and Cyrillic names, and leaves off a name its fonts cannot draw', () => {
    expect(pen.covers('Ρεξ Рекс')).toBe(true);
    expect(pen.covers('レックス')).toBe(false);
    const { pen: watching, lines } = watched();
    challengePreview(watching, { ...rex, name: 'レックス' });
    expect([...new Set(lines)]).toEqual(['BARKS', 'CHALLENGE', '43', 'are you a', 'good boy?', 'beat 43.']);
  });

  it('keeps the logo out of the corner where X writes the link’s title', () => {
    const { pen: watching, logos } = watched();
    challengePreview(watching, rex);
    expect(logos).toHaveLength(1);
    expect(logos[0]).toBeGreaterThan(PREVIEW.width * 0.7);
  });

  it('never lets a name become markup', () => {
    const picture = challengePreview(pen, { ...rex, name: '<b>"&$\'x' });
    expect(picture).not.toContain('<b>');
    expect(picture).not.toContain('&$');
  });
});

describe('the picture of a duel link', () => {
  it('has the link’s own address: the same three values', () => {
    expect(previewPath(rex)).toBe('/og/c.png?s=43&l=fr.de&n=Rex&v=1');
    expect(parsePreview('/og/c.png', '?s=43&l=fr.de&n=Rex&v=1')).toEqual(rex);
    expect(parsePreview('/og/c.png', '?s=43&l=fr.de')).toEqual({ ...rex, name: '' });
  });

  it('is one per link: three languages at most, as a link writes them', () => {
    const asked = parsePreview('/og/c.png', '?s=5&l=ja.it.fr.de&n=Rex');
    expect(asked?.langs).toEqual(['fr', 'de', 'it']);
    expect(previewPath(asked!)).toBe('/og/c.png?s=5&l=fr.de.it&n=Rex&v=1');
  });

  it('wears every flag of the sender’s badge: the link lists the ones its languages do not cover', () => {
    const polyglot: Challenge = { pairs: 60, langs: ['fr', 'de', 'it', 'es'], name: 'Rex', flags: ['en', 'fr', 'de', 'it', 'es', 'ja'] };
    expect(challengePath(polyglot)).toBe('/c/?s=60&l=fr.de.it&n=Rex&f=en.es.ja');
    expect(previewPath(polyglot)).toBe('/og/c.png?s=60&l=fr.de.it&n=Rex&f=en.es.ja&v=1');
    expect(parsePreview('/og/c.png', '?s=60&l=fr.de.it&n=Rex&f=en.es.ja&v=1')).toEqual({ ...polyglot, langs: ['fr', 'de', 'it'] });
    expect(parseChallenge('/c/', '?s=60&l=fr.de.it&n=Rex&f=en.es.ja')).toEqual({ ...polyglot, langs: ['fr', 'de', 'it'] });
    // A badge with the same flags as the link's languages adds nothing to the link.
    expect(challengePath({ ...rex, flags: ['fr', 'de'] })).toBe('/c/?s=43&l=fr.de&n=Rex');
    expect(parseChallenge('/c/', '?s=43&l=fr.de&n=Rex&f=fr.xx')).toEqual(rex);
    // The post's link lists them: the badge of someone who speaks four languages, on a board of one.
    expect(postText({ kind: 'barks', known: 'en', langs: ['fr'], pairs: 47, rival: null }, ['de', 'ja', 'fr', 'en'], 'Rex').split('\n')[1])
      .toBe(`${SITE_URL}/c/?s=47&l=fr&n=Rex&f=en.de.ja`);
    const { pen: watching } = watched();
    expect(challengePreview(watching, polyglot)).not.toBe(challengePreview(watching, { ...polyglot, flags: undefined }));
    expect(tagOf(sharePage(shell, polyglot)!, 'og:image:alt')).toBe('A metal dog tag stamped BARKS CHALLENGE and 60, with 6 flags on it. are you a good boy?');
  });

  it('is nothing without a score and a language, or at another address', () => {
    expect(parsePreview('/og/c.png', '')).toBeNull();
    expect(parsePreview('/og/c.png', '?s=abc&l=fr')).toBeNull();
    expect(parsePreview('/og/c.png', '?s=5&l=xx')).toBeNull();
    expect(parsePreview('/og/barks.png', '?s=5&l=fr')).toBeNull();
    expect(parsePreview('/c/', '?s=5&l=fr')).toBeNull();
  });
});

describe('the duel page', () => {

  it('says the club, the challenge and the question, whoever sent the link', () => {
    const tags = new Map(shareTags(null).map(([, key, value]) => [key, value]));
    expect(tags.get('og:title')).toBe('Good Boys Club · barks challenge');
    expect(tags.get('og:description')).toBe('are you a good boy? beat my score. match the pairs. beat the clock.');
    expect(tags.get('og:image')).toBe(`${SITE_URL}/og/barks.png?v=1`);
    expect(tags.get('og:url')).toBe(`${SITE_URL}/c/`);
    expect(tags.get('twitter:card')).toBe('summary_large_image');
  });

  it('points to the sender’s own picture where something can draw it', () => {
    const page = sharePage(shell, rex)!;
    expect(tagOf(page, 'og:image')).toBe(`${SITE_URL}/og/c.png?s=43&amp;l=fr.de&amp;n=Rex&amp;v=1`);
    expect(tagOf(page, 'og:url')).toBe(`${SITE_URL}/c/?s=43&amp;l=fr.de&amp;n=Rex`);
    expect(tagOf(page, 'og:description')).toBe('are you a good boy? beat Rex’s 43. match the pairs. beat the clock.');
    // The picture leaves off a name its fonts cannot draw, so its description names nobody.
    expect(tagOf(page, 'og:image:alt')).toBe('A metal dog tag stamped BARKS CHALLENGE and 43, with 2 flags on it. are you a good boy?');
    expect(tagOf(sharePage(shell, { ...rex, langs: ['fr'], name: 'レックス' })!, 'og:image:alt')).toBe('A metal dog tag stamped BARKS CHALLENGE and 43, with one flag on it. are you a good boy?');
  });

  it('is the game’s own page, with only the share block rewritten', () => {
    const page = sharePage(shell, null)!;
    const outside = (html: string) => html.replace(/<!-- share:start -->[\s\S]*<!-- share:end -->/, '');
    expect(outside(page)).toBe(outside(shell));
    expect(tagOf(page, 'og:image')).toBe(`${SITE_URL}/og/barks.png?v=1`);
    // Rewritten for everyone at build time, then again for one link.
    expect(sharePage(page, rex)).toBe(sharePage(shell, rex));
    expect(sharePage('<html></html>', rex)).toBeNull();
  });

  it('keeps a name inside its quotes', () => {
    const page = sharePage(shell, { ...rex, name: '"><b>$&x' })!;
    expect(page).not.toContain('<b>');
    expect(tagOf(page, 'og:description')).toBe('are you a good boy? beat &quot;&gt;&lt;b&gt;$&amp;x’s 43. match the pairs. beat the clock.');
    expect(page.split('<!-- share:start -->')).toHaveLength(2);
  });
});

describe('what Cloudflare runs for a duel link', () => {
  const site = 'https://barks.goodboys.club';
  const built = sharePage(shell, null)!;

  function setup(draw = async (challenge: Challenge) => new TextEncoder().encode(`png of ${challengePath(challenge)}`)) {
    const drawn = vi.fn(draw);
    const kept = new Map<string, Response>();
    const files = vi.fn(async (request: Request | URL) => {
      const { pathname } = new URL(request instanceof Request ? request.url : request);
      if (pathname === '/c/') return new Response(built, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      return new Response(`file ${pathname}`);
    });
    const env: Env = { ASSETS: { fetch: files } };
    const waiting: Promise<unknown>[] = [];
    const worker = handler({
      draw: drawn,
      kept: () => ({
        match: async (key) => kept.get((key as Request).url)?.clone(),
        put: async (key, response) => { kept.set((key as Request).url, response); },
      }),
    });
    const ask = async (path: string, init?: RequestInit) => {
      const response = await worker.fetch(new Request(`${site}${path}`, init), env, { waitUntil: (promise) => { waiting.push(promise); } });
      await Promise.all(waiting);
      return response;
    };
    return { ask, drawn, files, kept };
  }

  it('rewrites the duel page’s share tags for that very link', async () => {
    const { ask } = setup();
    const response = await ask('/c/?s=43&l=fr.de&n=Rex');
    const page = await response.text();
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(page).toBe(sharePage(built, rex));
    expect(page).toContain(`content="${site}/og/c.png?s=43&amp;l=fr.de&amp;n=Rex&amp;v=1"`);
  });

  it('leaves the duel page as built when the link carries no score', async () => {
    const { ask } = setup();
    expect(await (await ask('/c/')).text()).toBe(built);
    expect(await (await ask('/c/?s=abc&l=fr')).text()).toBe(built);
  });

  it('draws a link’s picture once, then keeps it', async () => {
    const { ask, drawn, kept } = setup();
    const first = await ask('/og/c.png?s=43&l=fr.de&n=Rex&v=1');
    expect(first.headers.get('content-type')).toBe('image/png');
    expect(first.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await first.text()).toBe('png of /c/?s=43&l=fr.de&n=Rex');
    // Whatever else is added to the address, it is the same link, so the same picture.
    const again = await ask('/og/c.png?n=Rex&s=043&l=de.fr&utm_source=x');
    expect(await again.text()).toBe('png of /c/?s=43&l=fr.de&n=Rex');
    expect(drawn).toHaveBeenCalledTimes(1);
    expect([...kept.keys()]).toEqual([`${site}/og/c.png?s=43&l=fr.de&n=Rex&v=1`]);
    await ask('/og/c.png?s=44&l=fr.de&n=Rex&v=1');
    expect(drawn).toHaveBeenCalledTimes(2);
  });

  it('falls back on the picture without a badge when it has nothing to draw, or cannot', async () => {
    const { ask, drawn } = setup(async () => { throw new Error('no renderer'); });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await (await ask('/og/c.png?s=abc')).text()).toBe('file /og/barks.png');
    expect(drawn).not.toHaveBeenCalled();
    expect(await (await ask('/og/c.png?s=43&l=fr')).text()).toBe('file /og/barks.png');
    expect(drawn).toHaveBeenCalledTimes(1);
  });

  it('hands everything else to the files', async () => {
    const { ask, drawn, files } = setup();
    expect(await (await ask('/')).text()).toBe('file /');
    expect(await (await ask('/og/barks.png')).text()).toBe('file /og/barks.png');
    expect(await (await ask('/og/c.png?s=43&l=fr', { method: 'POST' })).text()).toBe('file /og/c.png');
    expect(drawn).not.toHaveBeenCalled();
    expect(files).toHaveBeenCalledTimes(3);
  });
});

describe('the built pictures', () => {
  it('are the two previews, at the size every timeline expects', () => {
    for (const file of ['home', 'barks']) {
      const bytes = readFileSync(new URL(`../public/og/${file}.png`, import.meta.url));
      expect(bytes.subarray(1, 4).toString()).toBe('PNG');
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([PREVIEW.width, PREVIEW.height]);
    }
  });
});
