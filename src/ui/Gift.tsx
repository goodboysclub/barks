import { useState } from 'react';
import { PADLOCK } from '../brand/logo.ts';
import type { Strings } from '../i18n/strings.ts';
import { GIFT, giftLink, type Placement } from '../links.ts';
import { ChevronIcon } from './Icons.tsx';

/**
 * The treat for finishing the five levels of a language: a code for the boutique, the same for everyone.
 * One tap copies the code and opens the product; the code stays in plain sight for whoever would rather type it.
 */
export function Gift({ t, placement }: { t: Strings; placement: Placement }) {
  const [copied, setCopied] = useState(false);
  return (
    <a
      className="gift"
      href={giftLink(placement)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        navigator.clipboard?.writeText(GIFT.code).then(() => setCopied(true), () => undefined);
      }}
    >
      <img src={PADLOCK.url} alt="" width={PADLOCK.width} height={PADLOCK.height} />
      <span className="gift-text">
        <strong>{t.gift.offer}</strong>
        <span role="status">{copied ? t.gift.copied : t.gift.code}</span>
      </span>
      <ChevronIcon />
    </a>
  );
}
