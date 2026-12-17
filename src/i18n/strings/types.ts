import type { Meaning } from '../../data/praise.ts';
import { STAGES, type Speaker, type Stage } from '../../data/rows.ts';
import { LANGS, typo, upper, type Lang } from '../lang.ts';
import { GIFT } from '../../links.ts';

export type Verdict = 'won' | 'tied' | 'lost';
/** A duel has words for a win and for a tie. Falling behind is told by the two scores alone. */
type Verdicts = Record<Exclude<Verdict, 'lost'>, string>;
type StageKey = `${Stage}`;

/**
 * One interface language, as plain text. `{in}` is replaced by "in French";
 * `{n}`, `{a}`, `{b}`, `{score}`, `{time}`, `{name}`, `{city}`, `{pairs}`, `{done}` and `{total}` by their values.
 * In the challenge texts `{name}` is whoever sent the duel link.
 */
export interface Dict {
  readonly lang: Lang;
  /** "in French", ready to drop into a sentence. */
  readonly inLang: Record<Lang, string>;
  /** "that’s French" */
  readonly isLang: Record<Lang, string>;
  /** Where you land, with its preposition when the language needs one. Russian has its own joke. */
  readonly city: Record<Exclude<Lang, 'ru'>, string>;
  /** "47 pairs", with the plural the language needs. */
  pairs(n: number): string;
  readonly joke: string;
  readonly jokeRu: string;
  readonly tagline: string;
  readonly iSpeak: string;
  readonly teachMe: string;
  readonly swap: string;
  readonly addLang: string;
  readonly notice: string;
  readonly enterSound: string;
  readonly enterMuted: string;
  readonly sound: string;
  readonly reset: string;
  readonly resetSure: string;
  readonly resetDone: string;
  readonly path: string;
  readonly saved: string;
  readonly yourLangs: string;
  readonly stages: Record<StageKey, string>;
  readonly level: string;
  readonly best: string;
  readonly bestPairs: string;
  readonly newBest: string;
  readonly locked: string;
  readonly progressOf: string;
  readonly exit: string;
  readonly progress: string;
  readonly reviewsLeft: string;
  readonly time: string;
  readonly cueSir: string;
  readonly cuePup: string;
  readonly cueBark: string;
  readonly cueBuild: string;
  readonly cueListen: string;
  readonly cueMeans: string;
  readonly listen: string;
  readonly slower: string;
  readonly cantListen: string;
  readonly onceMore: string;
  readonly barkQuestion: string;
  readonly yourAnswer: string;
  readonly words: string;
  readonly hint: string;
  readonly hintGiven: string;
  readonly wrong: string;
  readonly wrongAgain: string;
  readonly means: string;
  readonly isRight: string;
  readonly isWrong: string;
  readonly check: string;
  readonly next: string;
  readonly gloss: Record<Meaning, string>;
  readonly scoreIn: string;
  readonly nextLevel: string;
  readonly start: string;
  readonly unlocked: string;
  /** What the handler announces when a level opens. */
  readonly intros: Record<Exclude<StageKey, '1' | 'barks'>, string>;
  readonly nowIn: string;
  readonly again: string;
  readonly z: {
    readonly sub: string;
    readonly mixed: string;
    readonly how: string;
    readonly faster: string;
    /** On the board when the clock runs out. */
    readonly time: string;
    /** The heading of the result: "47 pairs. good boy." */
    readonly done: string;
    readonly leash: string;
    /** A duel link without a name: "47 pairs to beat. your turn." */
    readonly challengeAnon: string;
    /** "REX got 47 pairs. your turn." */
    readonly challenge: string;
    readonly verdict: Verdicts;
    /** The other score, under the result: "REX: 47". */
    readonly versus: string;
    /** The same without a name: "to beat: 47". */
    readonly toBeat: string;
    /** Struck on the badge after a duel. */
    readonly stamp: Verdicts;
  };
  /** Written in the empty name field. */
  readonly nameAsk: string;
  /** The treat for finishing a language: `{product}` and `{code}` are the same in every language. */
  readonly gift: { readonly earned: string; readonly offer: string; readonly code: string; readonly copied: string };
  readonly showOff: string;
  readonly share: {
    readonly title: string;
    readonly post: string;
    readonly postOnX: string;
    readonly copyText: string;
    readonly saveImage: string;
    readonly close: string;
    readonly textCopied: string;
    readonly imageCopied: string;
    readonly imageNotCopied: string;
    readonly copyFailed: string;
    /** First person: the player is the one posting. */
    readonly zClaim: string;
    readonly zClaimWon: string;
    readonly zDare: string;
  };
}

/** What the screens call. Built once per language from its `Dict`. */
export interface Strings {
  tagline: string;
  joke(target: Lang): string;
  iSpeak: string;
  teachMe: string;
  swap: string;
  addLang: string;
  notice: string;
  enterSound: string;
  enterMuted: string;
  sound: string;
  reset: string;
  resetSure: string;
  resetDone: string;
  path: string;
  saved: string;
  yourLangs: string;
  stage(stage: Stage): string;
  /** "level 2 · at heel". The challenge has no number: "barks challenge". */
  level(stage: Stage): string;
  /** `score` is already written out: "6/7 · 0:48". */
  best(score: string): string;
  bestPairs(n: number): string;
  newBest: string;
  /** `first` is the level to finish before this one opens. */
  locked(first: Stage): string;
  progressOf(done: number, total: number): string;
  exit: string;
  progress(done: number): string;
  reviewsLeft(count: number): string;
  time: string;
  cue(speaker: Speaker, target: Lang): string;
  cueBark(target: Lang): string;
  cueBuild(target: Lang): string;
  cueListen: string;
  cueMeans: string;
  listen: string;
  slower: string;
  cantListen: string;
  onceMore: string;
  barkQuestion(target: Lang): string;
  yourAnswer: string;
  words: string;
  hint: string;
  hintGiven: string;
  thatIs(lang: Lang): string;
  wrong: string;
  wrongAgain: string;
  means: string;
  isRight: string;
  isWrong: string;
  check: string;
  next: string;
  gloss: Record<Meaning, string>;
  scoreIn(score: string, time: string): string;
  nextLevel: string;
  start(stage: Stage): string;
  unlocked: string;
  intro(stage: Stage): string;
  nowIn(lang: Lang): string;
  again: string;
  pairs(n: number): string;
  z: {
    sub: string;
    mixed: string;
    how: string;
    faster: string;
    time: string;
    done(pairs: number): string;
    leash: string;
    /** `name` is empty when the sender gave none. */
    challenge(name: string, pairs: number): string;
    verdict: Verdicts;
    /** The score that was to beat, with the sender's name when there is one. */
    versus(name: string, theirs: number): string;
    stamp: Verdicts;
  };
  nameAsk: string;
  gift: { earned: string; offer: string; code: string; copied: string };
  showOff: string;
  share: {
    title: string;
    post: string;
    postOnX: string;
    copyText: string;
    saveImage: string;
    close: string;
    textCopied: string;
    imageCopied: string;
    imageNotCopied: string;
    copyFailed: string;
    zClaim(pairs: number): string;
    zClaimWon(mine: number, theirs: number): string;
    zDare: string;
  };
}

/** Builds "in French", "that’s French"… for every language from its bare name. */
export const forms = (names: Record<Lang, string>, make: (name: string) => string) =>
  Object.fromEntries(LANGS.map((lang) => [lang, make(names[lang])])) as Record<Lang, string>;

/** Polish and Russian count 1 pair, 2 to 4 pairs, 5 pairs differently. */
export function slavic(n: number, one: string, few: string, many: string): string {
  const tens = n % 100;
  const units = n % 10;
  if (units === 1 && tens !== 11) return `${n} ${one}`;
  return `${n} ${units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : many}`;
}

type Values = Record<string, string | number>;

const fill = (template: string, values: Values) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));

/** 1 for the first level, 5 for the last. The challenge comes after them and wears no number. */
export const levelOf = (stage: Stage) => STAGES.indexOf(stage) + 1;

export function build(d: Dict): Strings {
  const say = (template: string, values: Values = {}) => typo(fill(template, values), d.lang);
  const plain = <T extends object>(part: T): T =>
    Object.fromEntries(Object.entries(part).map(([key, value]) => [key, typeof value === 'string' ? say(value) : value])) as T;
  const top = plain(d);
  // A name reads as it is stamped on the badge: in capitals.
  const who = (name: string) => upper(name, d.lang);
  return {
    ...top,
    gloss: d.gloss,
    joke: (target) => (target === 'ru' ? say(d.jokeRu) : say(d.joke, { city: d.city[target] })),
    stage: (stage) => d.stages[stage],
    level: (stage) => (stage === 'barks' ? d.stages.barks : say(d.level, { n: levelOf(stage), name: d.stages[stage] })),
    best: (score) => say(d.best, { score }),
    bestPairs: (n) => say(d.bestPairs, { pairs: d.pairs(n) }),
    locked: (first) => say(d.locked, { n: levelOf(first) }),
    progressOf: (done, total) => say(d.progressOf, { done, total }),
    progress: (n) => say(d.progress, { n }),
    reviewsLeft: (n) => say(d.reviewsLeft, { n }),
    cue: (speaker, target) => say(speaker === 'sir' ? d.cueSir : d.cuePup, { in: d.inLang[target] }),
    cueBark: (target) => say(d.cueBark, { in: d.inLang[target] }),
    cueBuild: (target) => say(d.cueBuild, { in: d.inLang[target] }),
    barkQuestion: (target) => say(d.barkQuestion, { in: d.inLang[target] }),
    thatIs: (lang) => say(d.isLang[lang]),
    scoreIn: (score, time) => say(d.scoreIn, { score, time }),
    start: (stage) => (stage === 'barks' ? d.stages.barks : say(d.start, { n: levelOf(stage) })),
    intro: (stage) => (stage === 1 || stage === 'barks' ? '' : say(d.intros[stage])),
    nowIn: (lang) => say(d.nowIn, { in: d.inLang[lang] }),
    pairs: (n) => d.pairs(n),
    z: {
      ...plain(d.z),
      done: (n) => say(d.z.done, { pairs: d.pairs(n) }),
      challenge: (name, n) => (name ? say(d.z.challenge, { name: who(name), pairs: d.pairs(n) }) : say(d.z.challengeAnon, { pairs: d.pairs(n) })),
      verdict: plain(d.z.verdict),
      versus: (name, b) => (name ? say(d.z.versus, { name: who(name), b }) : say(d.z.toBeat, { b })),
      stamp: plain(d.z.stamp),
    },
    gift: {
      earned: say(d.gift.earned),
      offer: say(d.gift.offer, GIFT),
      code: say(d.gift.code, GIFT),
      copied: say(d.gift.copied, GIFT),
    },
    share: {
      ...plain(d.share),
      zClaim: (n) => say(d.share.zClaim, { pairs: d.pairs(n) }),
      zClaimWon: (a, b) => say(d.share.zClaimWon, { a, b }),
    },
  };
}
