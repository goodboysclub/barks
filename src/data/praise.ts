import type { Lang } from '../i18n/lang.ts';

/** What a line of praise means. Each interface language glosses these four. */
export type Meaning = 'goodBoy' | 'thatsIt' | 'wellDone' | 'suchGoodBoy';
export type PraiseId = 'p0' | 'p1' | 'p2' | 'streak';

/** Praise is given, and spoken, in the language being learned. */
export interface Praise {
  readonly id: PraiseId;
  readonly text: string;
  readonly means: Meaning;
}

interface Lines {
  /** good boy · that's it · well done */
  readonly said: readonly [string, string, string];
  /** After three clean answers in a row. */
  readonly streak: string;
  /** Struck on a perfect tag. */
  readonly stamp: string;
}

const LINES: Record<Lang, Lines> = {
  en: { said: ['Good boy!', 'That’s it!', 'Atta boy!'], streak: 'Such a good boy!', stamp: 'GOOD BOY' },
  fr: { said: ['Bon chien !', 'Oui, c’est bien ça !', 'C’est bien !'], streak: 'Quel bon chien !', stamp: 'BON CHIEN' },
  de: { said: ['Braver Junge!', 'Genau so!', 'Fein gemacht!'], streak: 'So ein braver Junge!', stamp: 'BRAVER JUNGE' },
  it: { said: ['Bravo cucciolo!', 'Così!', 'Ben fatto!'], streak: 'Che bravo cucciolo!', stamp: 'BRAVO CUCCIOLO' },
  es: { said: ['¡Buen chico!', '¡Así!', '¡Muy bien!'], streak: '¡Qué buen chico!', stamp: 'BUEN CHICO' },
  el: { said: ['Καλό αγόρι!', 'Έτσι!', 'Μπράβο!'], streak: 'Τι καλό αγόρι!', stamp: 'ΚΑΛΟ ΑΓΟΡΙ' },
  pt: { said: ['Bom garoto!', 'Isso!', 'Muito bem!'], streak: 'Que bom garoto!', stamp: 'BOM GAROTO' },
  ru: { said: ['Хороший мальчик!', 'Вот так!', 'Молодец!'], streak: 'Какой хороший мальчик!', stamp: 'ХОРОШИЙ МАЛЬЧИК' },
  nl: { said: ['Brave jongen!', 'Zo ja!', 'Goed zo!'], streak: 'Wat een brave jongen!', stamp: 'BRAVE JONGEN' },
  pl: { said: ['Dobry chłopiec!', 'Właśnie tak!', 'Dobra robota!'], streak: 'Jaki dobry chłopiec!', stamp: 'DOBRY CHŁOPIEC' },
  zh: { said: ['乖狗狗！', '就是这样！', '真棒！'], streak: '真是只乖狗狗！', stamp: '乖狗狗' },
  ja: { said: ['いい子だ！', 'そうだ！', 'よくできた！'], streak: 'なんていい子だ！', stamp: 'いい子' },
};

const MEANS: readonly Meaning[] = ['goodBoy', 'thatsIt', 'wellDone'];
const IDS: readonly PraiseId[] = ['p0', 'p1', 'p2'];

const each = <T>(pick: (lines: Lines) => T) =>
  Object.fromEntries(Object.entries(LINES).map(([lang, lines]) => [lang, pick(lines)])) as Record<Lang, T>;

export const PRAISE: Record<Lang, readonly Praise[]> = each((lines) =>
  lines.said.map((text, i): Praise => ({ id: IDS[i] ?? 'p0', text, means: MEANS[i] ?? 'goodBoy' })),
);

export const STREAK_PRAISE: Record<Lang, Praise> = each((lines): Praise => ({ id: 'streak', text: lines.streak, means: 'suchGoodBoy' }));

/** Struck on a perfect tag, in the language being learned. */
export const PERFECT: Record<Lang, string> = each((lines) => lines.stamp);
