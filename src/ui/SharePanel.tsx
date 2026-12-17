import { useEffect, useMemo, useRef, useState } from 'react';
import { ENDONYM, type Lang } from '../i18n/lang.ts';
import type { Strings } from '../i18n/strings.ts';
import { CARD, drawCard } from '../share/card.ts';
import { flagsOf, postText, xComposerUrl, type BarksResult } from '../share/text.ts';
import { CloseIcon } from './Icons.tsx';

interface Props {
  readonly t: Strings;
  readonly result: BarksResult;
  readonly name: string;
  /** Languages the player barks in: their flags go on the badge and in the post. */
  readonly spoken: readonly Lang[];
  onClose(): void;
}

/** Phones hand the picture straight to the app the player picks. */
function canShareFile(file: File | null): boolean {
  return file !== null && matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }));
}

export function SharePanel({ t, result, name, spoken, onClose }: Props) {
  const s = t.share;
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  const text = useMemo(() => postText(result, spoken, name), [result, spoken, name]);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const alt = [name, t.stage('barks'), t.pairs(result.pairs), ...flagsOf(result, spoken).map((lang) => ENDONYM[lang])].filter(Boolean).join(', ');

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      title.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    let current = true;
    drawCard(result, name, spoken).then(
      (blob) => current && setFile(new File([blob], `gbc-barks-challenge-${result.pairs}.png`, { type: 'image/png' })),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [result, name, spoken]);

  const native = canShareFile(file);

  const post = async () => {
    if (native && file) {
      try {
        await navigator.share({ files: [file], text });
      } catch {
        // Closed the sheet, or the system refused: the other buttons remain.
      }
      return;
    }
    let copied = false;
    if (file) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        copied = true;
      } catch {
        copied = false;
      }
    }
    setMessage(copied ? s.imageCopied : s.imageNotCopied);
    window.open(xComposerUrl(text), '_blank', 'noopener,noreferrer');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(s.textCopied);
    } catch {
      setMessage(s.copyFailed);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="sheet share"
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div className="sheet-body">
        <header>
          <h2 id="share-title" ref={title} tabIndex={-1}>{s.title}</h2>
          <button type="button" className="icon-button" aria-label={s.close} onClick={onClose}><CloseIcon /></button>
        </header>
        <div className="share-preview">
          <div className="share-card" style={{ aspectRatio: `${CARD.width} / ${CARD.height}` }}>
            {url && <img src={url} alt={alt} width={CARD.width} height={CARD.height} />}
          </div>
          <p className="share-text">{text}</p>
        </div>
        <button type="button" className="primary" disabled={!file && !failed} onClick={() => void post()}>{native ? s.post : s.postOnX}</button>
        <div className="share-more">
          <button type="button" className="secondary" onClick={() => void copy()}>{s.copyText}</button>
          {url && file && <a className="secondary" href={url} download={file.name}>{s.saveImage}</a>}
        </div>
        <p role="status" className="quiet">{message}</p>
      </div>
    </dialog>
  );
}
