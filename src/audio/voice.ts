import { PRAISE, STREAK_PRAISE, type PraiseId } from '../data/praise.ts';
import { ROW_IDS, type RowId } from '../data/vocab.ts';
import type { Lang } from '../i18n/lang.ts';

export type ClipId = RowId | PraiseId;

/** The handler's voice: short clips made once, ahead of time. Silent until enabled. */
export interface Voice {
  setEnabled(on: boolean): void;
  /** Call from a tap, so phones allow the clips that follow. */
  unlock(): void;
  /** Fetches a language's clips ahead of its round. */
  warm(lang: Lang): void;
  /** Resolves to false when nothing could be played: sound off, clip missing, offline. */
  speak(lang: Lang, id: ClipId, options?: { slow?: boolean }): Promise<boolean>;
  stop(): void;
}

export const SLOW_RATE = 0.7;
/** Where heard clips are kept on the device. Change the number when a clip is replaced, so everyone gets the new one. */
export const VOICE_CACHE = 'voice-2';
export const clipUrl = (lang: Lang, id: ClipId) => `/voice/${lang}/${id}.mp3`;

export function clipIds(lang: Lang): ClipId[] {
  return [...ROW_IDS, ...PRAISE[lang].map((praise) => praise.id), STREAK_PRAISE[lang].id];
}

/** The shortest valid sound file: a few silent samples. */
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

export function createVoice(): Voice {
  let enabled = false;
  let player: HTMLAudioElement | null = null;
  let turn = 0;
  const clips = new Map<string, Promise<string>>();
  const warmed = new Set<Lang>();

  const element = () => (player ??= new Audio());

  // Clips kept under an earlier number were replaced since: the room they take is given back.
  if ('caches' in globalThis) {
    void caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('voice-') && name !== VOICE_CACHE).map((name) => caches.delete(name))))
      .catch(() => undefined);
  }

  // A clip already heard comes from the device, so the voice works offline from the first visit on.
  const fetched = async (url: string): Promise<Blob> => {
    const kept = 'caches' in globalThis ? await caches.open(VOICE_CACHE).catch(() => null) : null;
    const copy = await kept?.match(url);
    if (copy) return copy.blob();
    // Asked from the site, not from the browser's short-lived copy: this one is kept for good, so it has to be the current clip.
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error('No clip');
    void kept?.put(url, response.clone()).catch(() => undefined);
    return response.blob();
  };

  // Each clip is fetched whole and played from memory: no partial requests.
  const load = (url: string): Promise<string> => {
    let clip = clips.get(url);
    if (!clip) {
      clip = fetched(url).then((blob) => URL.createObjectURL(blob));
      clip.catch(() => clips.delete(url));
      clips.set(url, clip);
    }
    return clip;
  };

  const play = async (src: string, rate: number): Promise<boolean> => {
    try {
      const audio = element();
      audio.pause();
      audio.src = src;
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      await audio.play();
      return true;
    } catch {
      // No audio on this device, or the browser refused: the game is complete without it.
      return false;
    }
  };

  return {
    setEnabled(on) {
      enabled = on;
      if (!on) this.stop();
    },
    unlock() {
      if (enabled) void play(SILENCE, 1);
    },
    warm(lang) {
      if (!enabled || warmed.has(lang)) return;
      warmed.add(lang);
      for (const id of clipIds(lang)) load(clipUrl(lang, id)).catch(() => warmed.delete(lang));
    },
    async speak(lang, id, { slow = false } = {}) {
      if (!enabled) return false;
      turn += 1;
      const mine = turn;
      try {
        const src = await load(clipUrl(lang, id));
        // Another line was asked for meanwhile: this one loaded fine, it just lost its turn.
        if (mine !== turn || !enabled) return true;
        return await play(src, slow ? SLOW_RATE : 1);
      } catch {
        // A missing clip or no network: the line simply stays unspoken.
        return false;
      }
    },
    stop() {
      turn += 1;
      try {
        player?.pause();
      } catch {
        // Nothing was playing.
      }
    },
  };
}

/** For tests and for places with no voice at all. */
export const SILENT_VOICE: Voice = { setEnabled() {}, unlock() {}, warm() {}, speak: () => Promise.resolve(false), stop() {} };
