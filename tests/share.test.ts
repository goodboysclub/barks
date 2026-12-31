import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipIds, clipUrl } from '../src/audio/voice.ts';
import { FLAGS, flagMarkup } from '../src/brand/flags.ts';
import { fitStamp } from '../src/brand/tag.ts';
import { PERFECT, PRAISE, STREAK_PRAISE } from '../src/data/praise.ts';
import { PHRASES, ROW_IDS, STAGES } from '../src/data/vocab.ts';
import { ENDONYM, HTML_LANG, LANGS, nextLang, upper, type Lang } from '../src/i18n/lang.ts';
import { STRINGS, levelOf } from '../src/i18n/strings.ts';
import { CHALLENGE, GAME_NAME, GAME_SHORT, GAME_STAMP, boutiqueLink, overHttps, profileLink } from '../src/links.ts';
import { ROOM, STRIKE, badgeOf, flagSpots } from '../src/share/badge.ts';
import { challengePath, challengeUrl, parseChallenge, verdictOf } from '../src/share/challenge.ts';
import { flagsOf, outcomeOf, postText, scoreLine, xComposerUrl, type BarksResult, type RoundResult } from '../src/share/text.ts';

const round = (over: Partial<RoundResult> = {}): RoundResult => ({ kind: 'round', known: 'en', target: 'fr', deck: 3, score: 6, seconds: 48, ...over });
const barks = (over: Partial<BarksResult> = {}): BarksResult => ({ kind: 'barks', known: 'en', langs: ['fr', 'de', 'it'], pairs: 47, rival: null, ...over });

describe('the name', () => {
  it('is Good Boys Club Academy, and the score to share is the barks challenge', () => {
    expect(GAME_NAME).toBe('Good Boys Club Academy');
    expect(GAME_STAMP).toBe('ACADEMY');
    expect(GAME_SHORT.length).toBeLessThanOrEqual(12);
    expect(CHALLENGE).toBe('barks challenge');
    for (const lang of LANGS) expect(STRINGS[lang].stage('barks').toLowerCase()).toBe(CHALLENGE);
  });
});

describe('duel links', () => {
  it('are one page: the pairs to beat and the languages travel in the query', () => {
    expect(challengePath({ ...barks(), name: '' })).toBe('/c/?s=47&l=fr.de.it');
    expect(challengeUrl({ pairs: 3, langs: ['zh'], name: '' })).toBe('https://barks.goodboys.club/c/?s=3&l=zh');
    // The name the sender chose to show travels with them.
    expect(challengeUrl({ pairs: 3, langs: ['zh'], name: 'Good Boy' })).toBe('https://barks.goodboys.club/c/?s=3&l=zh&n=Good+Boy');
    // Three languages at most: the link stays short, and a newcomer is not thrown into eleven at once.
    expect(challengePath({ pairs: 9, langs: [...LANGS], name: '' })).toBe('/c/?s=9&l=en.fr.de');
  });

  it('come back as they left', () => {
    for (const sent of [
      { langs: ['fr', 'el', 'ja'] as Lang[], pairs: 112, name: '' }, { langs: ['en', 'fr', 'de'] as Lang[], pairs: 0, name: 'GOOD BOY REX' },
      { langs: ['pl'] as Lang[], pairs: 999, name: 'Рекс & Co' }, { langs: ['zh'] as Lang[], pairs: 7, name: '小狗 #1' },
    ]) {
      const url = new URL(challengeUrl(sent));
      expect(parseChallenge(url.pathname, url.search)).toEqual(sent);
      expect(parseChallenge(`${url.pathname}index.html`, url.search)).toEqual(sent);
      expect(parseChallenge('/c', url.search)).toEqual(sent);
    }
  });

  it.each([
    ['/', ''], ['/', '?s=12&l=fr'], ['/c/', ''], ['/c/', '?s=12'], ['/c/', '?l=fr'], ['/c/', '?s=-1&l=fr'], ['/c/', '?s=12&l=xx.yy'],
    ['/c/', '?s=1000&l=fr'], ['/c/', '?s=1e2&l=fr'], ['/c/extra/', '?s=12&l=fr'], ['/d/', '?s=12&l=fr'],
  ])('refuse %s%s', (path, query) => {
    expect(parseChallenge(path, query)).toBeNull();
  });

  it('keep the languages they know and forget the rest', () => {
    expect(parseChallenge('/c/', '?s=12&l=fr.nope.de.fr')).toEqual({ langs: ['fr', 'de'], pairs: 12, name: '' });
  });

  it('clean the name they carry: one line, twelve characters', () => {
    expect(parseChallenge('/c/', '?s=1&l=fr&n=%20%20Rex%0Athe%20very%20long%20name')!.name).toBe('Rex the very');
    expect(parseChallenge('/c/', '?s=1&l=fr&n=%20%20')!.name).toBe('');
  });
});

describe('who wins', () => {
  it('is whoever matched more pairs', () => {
    expect([verdictOf(3, 2), verdictOf(2, 2), verdictOf(1, 2)]).toEqual(['won', 'tied', 'lost']);
    expect(outcomeOf(barks())).toBeNull();
    expect(outcomeOf(barks({ rival: 50 }))).toBe('lost');
    expect(outcomeOf(barks({ rival: 47 }))).toBe('tied');
    expect(outcomeOf(barks({ rival: 12 }))).toBe('won');
  });
});

describe('the post', () => {
  it('says what was done, invites to bark along, then gives the link', () => {
    expect(postText(barks(), ['fr', 'de', 'it'])).toBe(
      'I just translated 47 pup commands before the clock ran out. Bark with me.\nhttps://barks.goodboys.club/c/?s=47&l=fr.de.it',
    );
    expect(postText(barks({ known: 'fr' }), ['fr', 'de', 'it'], 'REX')).toBe(
      'Je viens de traduire 47 ordres de dressage avant la fin du chrono. Aboie avec moi.\nhttps://barks.goodboys.club/c/?s=47&l=fr.de.it&n=REX',
    );
    // Whoever reads it did not see the duel: a win reads the same.
    expect(postText(barks({ rival: 30 }), [])).toBe(postText(barks(), []));
  });

  it('counts as each language does, the score in one sentence with nothing of the game’s own words', () => {
    for (const known of LANGS) {
      const { claim } = STRINGS[known].share;
      for (const n of [0, 1, 2, 5, 21, 22, 47, 101]) {
        expect(claim(n), known).toMatch(new RegExp(`^[^.。]*(?<!\\d)${n}(?!\\d)[^.。]*[.。][^.。\\d]+[.。]$`));
        expect(claim(n), known).not.toContain(STRINGS[known].pairs(n));
      }
      expect(claim(47), known).not.toMatch(/\bbarks\b|club|:|·/i);
    }
    const one = { en: '1 pup command ', fr: '1 ordre de', de: '1 Hundekommando ', it: '1 comando ', es: '1 orden ', pt: '1 comando ', nl: '1 hondencommando ', el: '1 εντολή ' };
    const two = { en: '2 pup commands ', fr: '2 ordres de', de: '2 Hundekommandos ', it: '2 comandi ', es: '2 órdenes ', pt: '2 comandos ', nl: '2 hondencommando’s ', el: '2 εντολές ' };
    for (const known of Object.keys(one) as (keyof typeof one)[]) {
      expect(STRINGS[known].share.claim(1)).toContain(one[known]);
      expect(STRINGS[known].share.claim(2)).toContain(two[known]);
    }
    // 21 counts like 1 in Russian, like 5 in Polish.
    const counted = (known: 'pl' | 'ru') => [0, 1, 2, 5, 12, 21, 22, 47, 101].map((n) => /\d+ \S+ [^\s,]+/.exec(STRINGS[known].share.claim(n))![0]);
    expect(counted('pl')).toEqual(['0 psich komend', '1 psią komendę', '2 psie komendy', '5 psich komend', '12 psich komend', '21 psich komend', '22 psie komendy', '47 psich komend', '101 psich komend']);
    expect(counted('ru')).toEqual(['0 собачьих команд', '1 собачью команду', '2 собачьи команды', '5 собачьих команд', '12 собачьих команд', '21 собачью команду', '22 собачьи команды', '47 собачьих команд', '101 собачью команду']);
  });

  it('goes with a badge that grows a flag with every language spoken', () => {
    expect(flagsOf(barks({ langs: ['fr'] }), ['de', 'ja', 'fr', 'en'])).toEqual(['en', 'fr', 'de', 'ja']);
    // The languages just played count, even one borrowed from a rival for the duel.
    expect(flagsOf(barks(), ['fr'])).toEqual(['fr', 'de', 'it']);
    expect(flagsOf(round({ target: 'it' }), ['fr'])).toEqual(['fr', 'it']);
  });

  it('writes capitals and scores as each language does', () => {
    expect(upper('Ελληνικά', 'el')).toBe('ΕΛΛΗΝΙΚΑ');
    expect(scoreLine({ score: 5, seconds: null })).toBe('5/7');
    expect(scoreLine({ score: 5, seconds: 125 })).toBe('5/7 · 2:05');
  });

  it('opens the X composer with the whole text', () => {
    const text = postText(barks(), []);
    expect(new URL(xComposerUrl(text)).searchParams.get('text')).toBe(text);
  });
});

describe('the badge', () => {
  const height = (width: number) => (width * 2) / 3;

  it('reads top to bottom: the name, barks challenge, the pairs, then the flags struck on the plate', () => {
    const badge = badgeOf(barks(), 'Rex', ['fr']);
    expect(badge.stamps.map((s) => s.text)).toEqual(['REX', 'BARKS CHALLENGE', '47']);
    expect(badge.flags.map((f) => f.lang)).toEqual(['fr', 'de', 'it']);
    expect(badge.strike).toBeNull();
    expect(badge.polished).toBe(false);
    // Without a name the two words take a line each, and no two lines share a height.
    const bare = badgeOf(barks(), '', []).stamps;
    expect(bare.map((s) => s.text)).toEqual(['BARKS', 'CHALLENGE', '47']);
    expect(new Set(bare.map((s) => s.y)).size).toBe(3);
  });

  it('is struck the same way for a level, with its score', () => {
    expect(badgeOf(round(), '', ['fr']).stamps.map((s) => s.text)).toEqual(['FRANÇAIS', '6/7']);
    expect(badgeOf(round({ target: 'ru' }), 'Rex', []).stamps.map((s) => s.text)).toEqual(['REX', 'РУССКИЙ', '6/7']);
    expect(badgeOf(round({ target: 'ru' }), 'Rex', []).flags.map((f) => f.lang)).toEqual(['ru']);
    const perfect = badgeOf(round({ score: 7, target: 'el' }), '', []);
    expect(perfect.strike).toEqual({ text: PERFECT.el, good: true, lang: 'el' });
    expect(perfect.polished).toBe(true);
  });

  it('takes a second strike after a duel won or tied, and none when behind', () => {
    expect(badgeOf(barks({ rival: 12 }), '', []).strike).toEqual({ text: 'WINNER', good: true, lang: 'en' });
    expect(badgeOf(barks({ rival: 47 }), '', []).strike).toMatchObject({ text: 'TIE', good: false });
    expect(badgeOf(barks({ rival: 90 }), '', []).strike).toBeNull();
  });

  it('keeps every flag, the score and the strike inside the plate without touching', () => {
    for (let count = 1; count <= LANGS.length; count += 1) {
      for (const rival of [null, 12]) {
        for (const name of ['', 'Rex']) {
          const badge = badgeOf(barks({ langs: LANGS.slice(0, count), rival }), name, []);
          expect(badge.flags).toHaveLength(count);
          const floor = rival === null ? ROOM.bottom : STRIKE.top;
          for (const flag of badge.flags) {
            expect(flag.x).toBeGreaterThanOrEqual(ROOM.left - 0.01);
            expect(flag.x + flag.width).toBeLessThanOrEqual(ROOM.left + ROOM.width + 0.01);
            expect(flag.y + height(flag.width)).toBeLessThanOrEqual(floor + 0.01);
            expect(flag.width).toBeGreaterThanOrEqual(rival === null ? 22 : 16);
          }
          // No two flags overlap.
          for (const a of badge.flags) {
            for (const b of badge.flags) {
              if (a === b) continue;
              const apart = a.x + a.width <= b.x + 0.01 || b.x + b.width <= a.x + 0.01 || a.y + height(a.width) <= b.y + 0.01 || b.y + height(b.width) <= a.y + 0.01;
              expect(apart, `${count} flags`).toBe(true);
            }
          }
          // The score sits between the heading and the flags, and stays big enough to read on a phone.
          const score = badge.stamps.at(-1)!;
          const heading = badge.stamps.at(-2)!;
          const top = Math.min(...badge.flags.map((f) => f.y));
          expect(score.y).toBeLessThan(top);
          expect(score.y - score.max * 0.72).toBeGreaterThanOrEqual(heading.y + 4);
          // A second strike never squeezes the score below half its size.
          expect(score.max).toBeGreaterThanOrEqual(rival === null ? 80 : 50);
        }
      }
    }
  });

  it('lays out one row up to six flags, two rows beyond, centred', () => {
    const rows = (count: number) => new Set(flagSpots(LANGS.slice(0, count), 230).spots.map((s) => s.y)).size;
    expect([1, 6, 7, 12].map(rows)).toEqual([1, 1, 2, 2]);
    const [only] = flagSpots(['fr'], 230).spots;
    expect(only!.x + only!.width / 2).toBeCloseTo(100);
    expect(flagSpots([], 230)).toEqual({ spots: [], top: 230 });
  });

  it('keeps wide signs inside the plate', () => {
    expect(fitStamp('ACADEMY', 60, 210)).toBe(60);
    expect(fitStamp('日本語', 90, 160)).toBe(53);
    expect(fitStamp('6/7', 86, 160)).toBe(86);
  });
});

describe('plain http', () => {
  it('goes to the same address over https, duel and all', () => {
    expect(overHttps('http://barks.goodboys.club/')).toBe('https://barks.goodboys.club/');
    expect(overHttps('http://barks.goodboys.club/c/?s=43&l=fr.de&n=Rex')).toBe('https://barks.goodboys.club/c/?s=43&l=fr.de&n=Rex');
  });

  it('leaves https and a local run where they are', () => {
    expect(overHttps('https://barks.goodboys.club/c/?s=43')).toBeNull();
    expect(overHttps('http://localhost:5173/')).toBeNull();
    expect(overHttps('http://127.0.0.1:8799/c/?s=43')).toBeNull();
  });
});

describe('links out', () => {
  it('say where they came from', () => {
    for (const placement of ['home', 'reward', 'barks'] as const) {
      for (const [link, host] of [[profileLink(placement), 'kinkverse.org'], [boutiqueLink(placement), 'goodboys.club']] as const) {
        const url = new URL(link.href);
        expect(url.protocol + url.host + url.pathname).toBe(`https:${host}/`);
        expect(Object.fromEntries(url.searchParams)).toEqual({
          utm_source: 'barks', utm_medium: 'referral', utm_campaign: 'barks', utm_content: placement,
        });
      }
    }
    expect(profileLink('home').label).toBe('Create Kinkverse profile');
    expect(boutiqueLink('home').label).toBe('Good Boys Club boutique');
  });
});

describe('twelve languages', () => {
  const walk = (value: unknown, path: string, out: Map<string, unknown>) => {
    if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`, out);
    else out.set(path, value);
  };
  const leaves = (lang: Lang) => {
    const out = new Map<string, unknown>();
    walk(STRINGS[lang], '', out);
    return out;
  };

  it('have a flag, a name and a voice each', () => {
    expect(LANGS).toEqual(['en', 'fr', 'de', 'it', 'es', 'pt', 'nl', 'pl', 'el', 'ru', 'zh', 'ja']);
    for (const lang of LANGS) {
      expect(FLAGS[lang].length).toBeGreaterThan(1);
      expect(flagMarkup(lang, 0, 0, 60)).toMatch(/^<svg[^>]+viewBox="0 0 60 40">.+<\/svg>$/);
      expect(ENDONYM[lang].length).toBeGreaterThan(1);
      expect(HTML_LANG[lang].startsWith(lang)).toBe(true);
      expect(nextLang(lang, lang === 'en' ? 'fr' : 'en')).not.toBe(lang);
    }
    expect(HTML_LANG.pt).toBe('pt-BR');
  });

  it('say the same things: every interface has every text', () => {
    const reference = [...leaves('en').keys()].sort();
    for (const lang of LANGS) {
      const mine = leaves(lang);
      expect([...mine.keys()].sort(), lang).toEqual(reference);
      for (const [path, value] of mine) {
        if (typeof value === 'string') expect(value.trim().length, `${lang}${path}`).toBeGreaterThan(0);
      }
    }
  });

  it('fill every blank in every sentence', () => {
    for (const known of LANGS) {
      const t = STRINGS[known];
      const said = [
        ...LANGS.flatMap((l) => [t.cue('sir', l), t.cue('pup', l), t.cueBark(l), t.cueBuild(l), t.barkQuestion(l), t.thatIs(l), t.nowIn(l)]),
        ...STAGES.flatMap((s) => [t.stage(s), t.level(s), t.start(s), t.locked(s), ...(s === 1 || s === 'barks' ? [] : [t.intro(s)])]),
        ...[0, 1, 2, 3, 5, 12, 21, 22, 47, 101].flatMap((n) => [t.pairs(n), t.bestPairs(n), t.z.done(n), t.z.challenge('', n), t.z.challenge('Rex', n), t.share.claim(n), t.progress(n), t.reviewsLeft(n)]),
        ...(['won', 'tied'] as const).flatMap((v) => [t.z.verdict[v], t.z.stamp[v]]),
        t.z.versus('', 30), t.z.versus('Rex', 30), t.z.time, t.nameAsk, t.gift.earned, t.gift.offer, t.gift.code, t.gift.copied,
        t.best('6/7 · 0:48'), t.scoreIn('6/7', '0:48'), t.progressOf(2, 5),
        t.tagline, t.enterSound, t.enterMuted, t.z.playShare,
      ];
      for (const line of said) {
        expect(line, known).not.toMatch(/[{}]|undefined|NaN|\[object/);
        expect(line.trim().length, known).toBeGreaterThan(0);
      }
      expect(t.intro(1)).toBe('');
      expect(t.level(2)).toContain(String(levelOf(2)));
      // The challenge is no level: it wears its name, never a number.
      expect(t.intro('barks')).toBe('');
      expect(t.level('barks')).toBe(t.stage('barks'));
      expect(t.start('barks')).toBe(t.stage('barks'));
      expect(t.showOff).toBe(t.share.title);
      expect(t.enterSound).toContain('18');
      expect(t.enterMuted).toContain('18');
    }
    expect(STRINGS.en.tagline).toBe('woof woof. good boy.');
    expect(STRINGS.en.level(2)).toBe('level 2 · at heel');
    expect([1, 21, 22].map(STRINGS.pl.pairs)).toEqual(['1 para', '21 par', '22 pary']);
    expect(STRINGS.ru.pairs(47)).toBe('47 пар');
  });

  it('have the 24 lines each, all different, and four lines of praise', () => {
    for (const lang of LANGS) {
      const lines = ROW_IDS.map((id) => PHRASES[lang][id]);
      expect(lines).toHaveLength(24);
      expect(new Set(lines).size).toBe(24);
      expect(lines.every((line) => line.trim() === line && line.length > 1 && !line.includes('|'))).toBe(true);
      expect(new Set([...PRAISE[lang].map((p) => p.text), STREAK_PRAISE[lang].text]).size).toBe(4);
      expect(PRAISE[lang].map((p) => p.id)).toEqual(['p0', 'p1', 'p2']);
      expect(STREAK_PRAISE[lang].id).toBe('streak');
      expect(PERFECT[lang].length).toBeGreaterThan(1);
    }
  });

  it('have one voice clip per line, the same list the voice script reads', () => {
    const lines = JSON.parse(readFileSync('scripts/voices/lines.json', 'utf8')) as { lang: Lang; id: string; text: string }[];
    expect(lines).toHaveLength(LANGS.length * 28);
    const wanted = LANGS.flatMap((lang) => clipIds(lang).map((id) => `${lang}/${id}`)).sort();
    expect(lines.map((line) => `${line.lang}/${line.id}`).sort()).toEqual(wanted);
    for (const line of lines) {
      const praise = [...PRAISE[line.lang], STREAK_PRAISE[line.lang]].find((p) => p.id === line.id);
      expect(line.text).toBe(praise ? praise.text : PHRASES[line.lang][line.id as (typeof ROW_IDS)[number]]);
    }
    expect(clipUrl('pt', 'bark')).toBe('/voice/pt/bark.mp3');
  });
});
