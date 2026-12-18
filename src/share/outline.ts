/** The little of a font that drawing text as outlines takes. opentype.js gives it; the game itself never loads one. */
export interface Face {
  charToGlyphIndex(sign: string): number;
  getAdvanceWidth(text: string, size: number): number;
  getPath(text: string, x: number, y: number, size: number): { toPathData(decimals: number): string };
}

export type FontName = 'stamp' | 'body';

export interface TextOptions {
  readonly font?: FontName;
  readonly size: number;
  readonly x: number;
  readonly y: number;
  readonly fill: string;
  readonly anchor?: 'start' | 'middle' | 'end';
  /** Shrinks the text to fit this width. */
  readonly room?: number;
}

export interface Outliner {
  /** Text as SVG paths, so a picture never depends on installed fonts. */
  text(value: string, options: TextOptions): string;
  width(value: string, font: FontName, size: number): number;
  /** False when a sign has no outline in these fonts, as Chinese, Japanese and emoji do not. */
  covers(value: string, font?: FontName): boolean;
}

/** `faces` are tried in order for each sign: Latin first, then Greek and Cyrillic. */
export function outliner(faces: Record<FontName, readonly Face[]>): Outliner {
  const has = (face: Face, sign: string) => face.charToGlyphIndex(sign) > 0;

  /** Splits a line into stretches that one font can draw. */
  function runs(value: string, font: FontName) {
    const out: { face: Face; text: string }[] = [];
    for (const sign of value) {
      const face = faces[font].find((candidate) => has(candidate, sign)) ?? faces[font][0]!;
      const last = out.at(-1);
      if (last && last.face === face) last.text += sign;
      else out.push({ face, text: sign });
    }
    return out;
  }

  const measure = (parts: ReturnType<typeof runs>, size: number) => parts.reduce((sum, part) => sum + part.face.getAdvanceWidth(part.text, size), 0);

  return {
    text(value, { font = 'stamp', size, x, y, fill, anchor = 'start', room = Infinity }) {
      const parts = runs(value, font);
      const full = measure(parts, size);
      const fitted = full > room ? (size * room) / full : size;
      let left = anchor === 'middle' ? x - measure(parts, fitted) / 2 : anchor === 'end' ? x - measure(parts, fitted) : x;
      return parts.map((part) => {
        const d = part.face.getPath(part.text, left, y, fitted).toPathData(2);
        left += part.face.getAdvanceWidth(part.text, fitted);
        return `<path d="${d}" fill="${fill}"/>`;
      }).join('');
    },
    width: (value, font, size) => measure(runs(value, font), size),
    covers: (value, font = 'stamp') => Array.from(value).every((sign) => faces[font].some((face) => has(face, sign))),
  };
}
