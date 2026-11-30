"use client";

/**
 * One audio engine for the whole homepage (intro and falling ball).
 *  - Shared, so the tap on Enter unlocks sound for everything after it:
 *    phones only allow sound that starts inside a tap, and the ball's sound
 *    begins later, after the intro.
 *  - "playback" latency: a larger buffer, so busy frames (animations, the
 *    3D scene) never starve the audio — no crackling. Every sound here is
 *    scheduled ahead, so the extra few milliseconds are never heard.
 */
let ctx: AudioContext | null = null;

export function sharedAudio(): AudioContext {
  if (!ctx || ctx.state === "closed") {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    try {
      ctx = new Ctx({ latencyHint: "playback" });
    } catch {
      ctx = new Ctx();
    }
  }
  return ctx;
}

/** Call inside a tap or click: lets the browser start sound for the page. */
export function unlockAudio(): Promise<boolean> {
  try {
    const c = sharedAudio();
    // iOS also wants something to actually play inside the tap.
    const b = c.createBuffer(1, 1, c.sampleRate);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
    return c.state === "running" ? Promise.resolve(true) : c.resume().then(() => c.state === "running", () => false);
  } catch {
    return Promise.resolve(false);
  }
}

/** A soft hall reverb impulse, made once and reused. */
let irCache: AudioBuffer | null = null;
export function hallImpulse(c: AudioContext): AudioBuffer {
  if (irCache && irCache.sampleRate === c.sampleRate) return irCache;
  const len = Math.round(c.sampleRate * 2);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return (irCache = ir);
}

/** A gentle limiter so overlapping sounds never clip (clipping = crackle). */
export function limiter(c: AudioContext): DynamicsCompressorNode {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.003;
  comp.release.value = 0.25;
  return comp;
}
