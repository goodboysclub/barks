import { FLAG, FLAGS } from '../brand/flags.ts';
import type { Lang } from '../i18n/lang.ts';

/** Decorative: whoever shows a flag also names the language in text. */
export function Flag({ lang, className = '' }: { lang: Lang; className?: string }) {
  return (
    <svg viewBox={`0 0 ${FLAG.width} ${FLAG.height}`} className={`flag ${className}`} aria-hidden="true">
      {FLAGS[lang].map((shape, i) => (
        <path key={i} d={shape.d} fill={shape.fill ?? 'none'} stroke={shape.stroke} strokeWidth={shape.width} />
      ))}
    </svg>
  );
}
