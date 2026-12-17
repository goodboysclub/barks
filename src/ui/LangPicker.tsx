import { useEffect, useRef } from 'react';
import { DECKS } from '../data/vocab.ts';
import { cleared, type Saved } from '../game/storage.ts';
import { ENDONYM, HTML_LANG, LANGS, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { Flag } from './Flags.tsx';
import { CloseIcon } from './Icons.tsx';

interface Props {
  readonly t: Strings;
  readonly title: string;
  readonly value: Lang;
  /** Given for the language being learned: each flag then shows how far it has got. */
  readonly saved?: Saved;
  onPick(lang: Lang): void;
  onClose(): void;
}

/** Twelve flags in a grid, each with its language's own name. */
export function LangPicker({ t, title, value, saved, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
    el.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, []);

  return (
    <dialog
      ref={dialog}
      className="sheet picker"
      aria-labelledby="picker-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div className="sheet-body">
        <header>
          <h2 id="picker-title">{title}</h2>
          <button type="button" className="icon-button" aria-label={t.share.close} onClick={onClose}><CloseIcon /></button>
        </header>
        <div className="lang-grid">
          {LANGS.map((lang) => {
            const done = saved ? cleared(saved, lang) : 0;
            return (
              <button key={lang} type="button" className="lang-card" aria-pressed={lang === value} onClick={() => onPick(lang)}>
                <Flag lang={lang} />
                <span lang={HTML_LANG[lang]}>{ENDONYM[lang]}</span>
                {done > 0 && (
                  <span className="lang-progress">
                    <span aria-hidden="true">{done}/{DECKS.length}</span>
                    <span className="sr-only">{t.progressOf(done, DECKS.length)}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
