import { LOGO } from '../brand/logo.ts';
import { boutiqueLink, type Placement } from '../links.ts';

/** The Good Boys Club logo, black on its green label. It leads to the boutique. */
export function BrandLabel({ placement }: { placement: Placement }) {
  const link = boutiqueLink(placement);
  return (
    <a className="brand" lang="en" href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.label}>
      <span className="brand-label"><img src={LOGO.url} alt="" width={LOGO.width} height={LOGO.height} /></span>
    </a>
  );
}
