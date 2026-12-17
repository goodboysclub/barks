export const LANGS = ['en', 'fr', 'de', 'it', 'es', 'pt', 'nl', 'pl', 'el', 'ru', 'zh', 'ja'] as const;
export type Lang = (typeof LANGS)[number];

export const ENDONYM: Record<Lang, string> = {
  en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano', es: 'Español', pt: 'Português',
  nl: 'Nederlands', pl: 'Polski', el: 'Ελληνικά', ru: 'Русский', zh: '中文', ja: '日本語',
};

/** The value for the HTML `lang` attribute. Portuguese is Brazilian, Chinese is simplified Mandarin. */
export const HTML_LANG: Record<Lang, string> = {
  en: 'en', fr: 'fr', de: 'de', it: 'it', es: 'es', pt: 'pt-BR',
  nl: 'nl', pl: 'pl', el: 'el', ru: 'ru', zh: 'zh-Hans', ja: 'ja',
};

/** Chinese and Japanese write no spaces between words. */
export const UNSPACED: readonly Lang[] = ['zh', 'ja'];

/** Capitals the way the language writes them: Greek drops its accents. */
export const upper = (text: string, lang: Lang): string => text.toLocaleUpperCase(HTML_LANG[lang]);

/** Joins two sentences and ends on a colon, as the language punctuates. */
export function lead(first: string, second: string, lang: Lang): string {
  if (UNSPACED.includes(lang)) return `${first}${second}：`;
  return `${first} ${second}${lang === 'fr' ? NBSP : ''}:`;
}

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** First supported browser language, else English. */
export function detectKnown(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return 'en';
}

/** French for English speakers, English for everyone else. */
export function defaultTarget(known: Lang): Lang {
  return known === 'en' ? 'fr' : 'en';
}

/** The language to learn after `target`: the next one in the list that is not the player's own. */
export function nextLang(known: Lang, target: Lang): Lang {
  const start = LANGS.indexOf(target);
  for (let step = 1; step <= LANGS.length; step++) {
    const lang = LANGS[(start + step) % LANGS.length];
    if (lang && lang !== known && lang !== target) return lang;
  }
  return defaultTarget(known);
}

const NBSP = '\u00a0';

/** French puts a space before ! ? : ; and inside « ». Keep it from wrapping. */
export function typo(text: string, lang: Lang): string {
  if (lang !== 'fr') return text;
  return text.replace(/ ([!?:;»])/g, `${NBSP}$1`).replace(/« /g, `«${NBSP}`);
}


