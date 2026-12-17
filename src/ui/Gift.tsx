import { useState } from 'react';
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
      {/* What is won, as a price tag: the cut, what it is on, the code. Read aloud as one sentence. */}
      <span className="gift-off" aria-hidden="true">{GIFT.off}</span>
      <span className="gift-text">
        <span className="sr-only">{t.gift.offer}</span>
        <strong aria-hidden="true" lang="en">{GIFT.product}</strong>
        <span className="gift-code" role="status">{copied ? t.gift.copied : t.gift.code}</span>
      </span>
      <ChevronIcon />
    </a>
  );
}
