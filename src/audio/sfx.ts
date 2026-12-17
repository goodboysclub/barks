/** Everything is synthesized. Silent until enabled, and only after a gesture. */
export interface Sfx {
  setEnabled(on: boolean): void;
  click(): void;
  /** Metallic clink. `step` (0-6) climbs a scale as studs fill up. */
  clink(step?: number): void;
  error(): void;
  finish(): void;
  /** Filtered "yip", once or twice to follow the written bark. */
  yip(times: number): void;
}

const SCALE = [0, 2, 4, 7, 9, 12, 14];

export function createSfx(): Sfx {
  let enabled = false;
  let context: AudioContext | null = null;
  let master: GainNode | null = null;

  const play = (draw: (ctx: AudioContext, out: AudioNode, now: number) => void) => {
    if (!enabled) return;
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0.5;
        master.connect(context.destination);
      }
      if (context.state !== 'running') void context.resume().catch(() => undefined);
      draw(context, master!, context.currentTime + 0.01);
    } catch {
      // No audio on this device: the game is complete without it.
    }
  };

  const tone = (
    ctx: AudioContext, out: AudioNode, at: number, length: number,
    { type = 'sine' as OscillatorType, from, to = from, gain }: { type?: OscillatorType; from: number; to?: number; gain: number },
  ) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(env).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  };

  const metal = (ctx: AudioContext, out: AudioNode, at: number, base: number, length: number, gain: number) => {
    // Inharmonic partials make it read as a small piece of metal.
    for (const [ratio, level] of [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.93, 0.14]] as const) {
      tone(ctx, out, at, length / Math.sqrt(ratio), { from: base * ratio, gain: gain * level });
    }
  };

  return {
    setEnabled(on) {
      enabled = on;
      if (!on) void context?.suspend().catch(() => undefined);
    },
    click: () => play((ctx, out, now) => {
      tone(ctx, out, now, 0.035, { type: 'square', from: 190, to: 90, gain: 0.12 });
      tone(ctx, out, now, 0.012, { type: 'triangle', from: 2400, gain: 0.08 });
    }),
    clink: (step = 2) => play((ctx, out, now) => {
      const base = 880 * 2 ** ((SCALE[Math.max(0, Math.min(step, 6))] ?? 4) / 12);
      metal(ctx, out, now, base, 0.42, 0.2);
    }),
    error: () => play((ctx, out, now) => {
      tone(ctx, out, now, 0.2, { type: 'triangle', from: 196, to: 147, gain: 0.2 });
    }),
    finish: () => play((ctx, out, now) => {
      metal(ctx, out, now, 880, 0.5, 0.2);
      metal(ctx, out, now + 0.19, 1318.5, 1.1, 0.24);
    }),
    yip: (times) => play((ctx, out, now) => {
      for (let i = 0; i < times; i += 1) {
        const at = now + 0.09 + i * 0.2;
        const osc = ctx.createOscillator();
        const band = ctx.createBiquadFilter();
        const env = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, at);
        osc.frequency.exponentialRampToValueAtTime(760, at + 0.045);
        osc.frequency.exponentialRampToValueAtTime(260, at + 0.14);
        band.type = 'bandpass';
        band.Q.value = 3.2;
        band.frequency.setValueAtTime(750, at);
        band.frequency.exponentialRampToValueAtTime(1900, at + 0.05);
        band.frequency.exponentialRampToValueAtTime(620, at + 0.14);
        env.gain.setValueAtTime(0.0001, at);
        env.gain.exponentialRampToValueAtTime(0.5, at + 0.018);
        env.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
        osc.connect(band).connect(env).connect(out);
        osc.start(at);
        osc.stop(at + 0.17);
      }
    }),
  };
}
