import type { Lang } from '../i18n/lang.ts';

/** Flags are drawn here so they look the same everywhere, Windows included. */
export const FLAG = { width: 60, height: 40 } as const;

export interface FlagShape {
  readonly d: string;
  readonly fill?: string;
  readonly stroke?: string;
  readonly width?: number;
}

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const disc = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const round = (n: number) => Math.round(n * 100) / 100;

function star(cx: number, cy: number, r: number, turn = 0): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2 + turn;
    const reach = i % 2 === 0 ? r : r * 0.382;
    return `${round(cx + Math.cos(angle) * reach)} ${round(cy + Math.sin(angle) * reach)}`;
  });
  return `M${points.join('L')}Z`;
}

const across = (...fills: string[]): FlagShape[] =>
  fills.map((fill, i) => ({ d: rect(0, (FLAG.height / fills.length) * i, FLAG.width, FLAG.height / fills.length), fill }));
const down = (...fills: string[]): FlagShape[] =>
  fills.map((fill, i) => ({ d: rect((FLAG.width / fills.length) * i, 0, FLAG.width / fills.length, FLAG.height), fill }));

const GREEK_BLUE = '#0D5EAF';
const STRIPE = FLAG.height / 9;

/** United Kingdom for English, Spain for Spanish, Brazil for Portuguese: the owner's choice. */
export const FLAGS: Record<Lang, readonly FlagShape[]> = {
  en: [
    { d: rect(0, 0, 60, 40), fill: '#012169' },
    { d: 'M0 0L60 40M60 0L0 40', stroke: '#FFFFFF', width: 8 },
    { d: 'M0 0L60 40M60 0L0 40', stroke: '#C8102E', width: 2.7 },
    { d: 'M30 0V40M0 20H60', stroke: '#FFFFFF', width: 13.4 },
    { d: 'M30 0V40M0 20H60', stroke: '#C8102E', width: 8 },
  ],
  fr: down('#0055A4', '#FFFFFF', '#EF4135'),
  de: across('#000000', '#DD0000', '#FFCE00'),
  it: down('#009246', '#FFFFFF', '#CE2B37'),
  es: [
    { d: rect(0, 0, 60, 40), fill: '#AA151B' },
    { d: rect(0, 10, 60, 20), fill: '#F1BF00' },
  ],
  pt: [
    { d: rect(0, 0, 60, 40), fill: '#009C3B' },
    { d: 'M30 4.5L55 20L30 35.5L5 20Z', fill: '#FFDF00' },
    { d: disc(30, 20, 8.6), fill: '#002776' },
    { d: 'M21.7 17.6Q31 16.4 38.2 22.4', stroke: '#FFFFFF', width: 1.5 },
  ],
  nl: across('#AE1C28', '#FFFFFF', '#21468B'),
  pl: across('#FFFFFF', '#DC143C'),
  el: [
    { d: rect(0, 0, 60, 40), fill: GREEK_BLUE },
    ...[1, 3, 5, 7].map((i) => ({ d: rect(0, round(STRIPE * i), 60, round(STRIPE)), fill: '#FFFFFF' })),
    { d: rect(0, 0, round(STRIPE * 5), round(STRIPE * 5)), fill: GREEK_BLUE },
    { d: rect(round(STRIPE * 2), 0, round(STRIPE), round(STRIPE * 5)), fill: '#FFFFFF' },
    { d: rect(0, round(STRIPE * 2), round(STRIPE * 5), round(STRIPE)), fill: '#FFFFFF' },
  ],
  ru: across('#FFFFFF', '#0039A6', '#D52B1E'),
  zh: [
    { d: rect(0, 0, 60, 40), fill: '#EE1C25' },
    { d: star(10, 10, 6), fill: '#FFFF00' },
    { d: star(20, 4, 2, 0.4), fill: '#FFFF00' },
    { d: star(24, 8, 2, 0.8), fill: '#FFFF00' },
    { d: star(24, 14, 2, 0), fill: '#FFFF00' },
    { d: star(20, 18, 2, 0.4), fill: '#FFFF00' },
  ],
  ja: [
    { d: rect(0, 0, 60, 40), fill: '#FFFFFF' },
    { d: disc(30, 20, 12), fill: '#BC002D' },
  ],
};

/** For plain text only, such as a post. Screens and pictures use the drawn flags. */
export const FLAG_EMOJI: Record<Lang, string> = {
  en: '🇬🇧', fr: '🇫🇷', de: '🇩🇪', it: '🇮🇹', es: '🇪🇸', pt: '🇧🇷',
  nl: '🇳🇱', pl: '🇵🇱', el: '🇬🇷', ru: '🇷🇺', zh: '🇨🇳', ja: '🇯🇵',
};

/** One flag as SVG markup, for the scripts that draw link previews. */
export function flagMarkup(lang: Lang, x: number, y: number, width: number): string {
  const height = (width * FLAG.height) / FLAG.width;
  const shapes = FLAGS[lang].map(({ d, fill, stroke, width: line }) =>
    `<path d="${d}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${line ?? 1}"` : ''}/>`).join('');
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="0 0 ${FLAG.width} ${FLAG.height}">${shapes}</svg>`;
}
