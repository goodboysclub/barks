/** Counts only the time spent answering. Pure: whoever uses it supplies the clock. */
export interface Stopwatch {
  /** Milliseconds counted so far. */
  readonly total: number;
  /** When it was last started, or null while paused. */
  readonly since: number | null;
}

export const IDLE: Stopwatch = { total: 0, since: null };
/** A round is shared as minutes and seconds, so it stops under an hour. */
export const MAX_SECONDS = 3599;

export const start = (watch: Stopwatch, now: number): Stopwatch =>
  (watch.since === null ? { ...watch, since: now } : watch);

export const stop = (watch: Stopwatch, now: number): Stopwatch =>
  (watch.since === null ? watch : { total: watch.total + Math.max(0, now - watch.since), since: null });

export const read = (watch: Stopwatch, now: number): number =>
  watch.total + (watch.since === null ? 0 : Math.max(0, now - watch.since));

export const toSeconds = (ms: number): number => Math.min(MAX_SECONDS, Math.max(1, Math.round(ms / 1000)));

/** 48 → "0:48" */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
