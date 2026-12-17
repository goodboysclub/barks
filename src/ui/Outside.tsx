import { boutiqueLink, profileLink, type Placement } from '../links.ts';

/** The two quiet links out, same labels in every language. Nothing in the game depends on them. */
export function Outside({ placement }: { placement: Placement }) {
  return (
    <nav className="outside">
      {[profileLink(placement), boutiqueLink(placement)].map((link) => (
        <a key={link.href} lang="en" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
      ))}
    </nav>
  );
}
