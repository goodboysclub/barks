import { SoundIcon } from './Icons.tsx';

export function SoundToggle({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="icon-button" aria-pressed={on} aria-label={label} onClick={onToggle}>
      <SoundIcon on={on} />
    </button>
  );
}
