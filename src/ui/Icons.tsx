const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true } as const;

export const CloseIcon = () => <svg {...base}><path d="M5 5l14 14M19 5L5 19" /></svg>;
export const CheckIcon = () => <svg {...base} strokeWidth={3}><path d="M4 12.5l5.5 5.5L20 6.5" /></svg>;
export const RingIcon = () => <svg {...base} strokeWidth={3}><circle cx="12" cy="12" r="7" /></svg>;
export const SwapIcon = () => <svg {...base}><path d="M4 8h15l-4-4M20 16H5l4 4" /></svg>;
export const ShareIcon = () => <svg {...base}><path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7" /></svg>;
export const ChevronIcon = () => <svg {...base} strokeWidth={2.5}><path d="M9 5l7 7-7 7" /></svg>;
export const SoundIcon = ({ on }: { on: boolean }) => (
  <svg {...base}>
    <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" />
    {on ? <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
  </svg>
);
