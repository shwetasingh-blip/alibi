/**
 * Tiny synthesized sound effects (Web Audio, no files to download).
 * Browsers only allow sound after the player taps something, which every effect here follows.
 */
const MUTE_KEY = "alibi.muted";
let ctx: AudioContext | null = null;
let muted: boolean | null = null;

export function isMuted(): boolean {
  if (muted === null) muted = typeof window !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
  return muted;
}
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem(MUTE_KEY, m ? "1" : "0");
}

function ac(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; to?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.15, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, opts: { vol?: number; at?: number; freq?: number; q?: number } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + (opts.at ?? 0);
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = opts.freq ?? 1800;
  f.Q.value = opts.q ?? 1;
  const g = c.createGain();
  g.gain.value = opts.vol ?? 0.2;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && !isMuted()) navigator.vibrate?.(pattern);
}

export const sfx = {
  tap: () => tone(520, 0.05, { type: "triangle", vol: 0.06 }),
  key: () => noise(0.025, { vol: 0.05, freq: 3500, q: 2 }),
  send: () => tone(440, 0.12, { type: "triangle", vol: 0.08, to: 880 }),
  reply: () => {
    tone(660, 0.08, { type: "sine", vol: 0.07 });
    tone(990, 0.1, { type: "sine", vol: 0.06, at: 0.07 });
  },
  whoosh: () => noise(0.25, { vol: 0.12, freq: 900, q: 0.6 }),
  paper: () => noise(0.18, { vol: 0.1, freq: 2600, q: 0.8 }),
  stamp: () => {
    tone(90, 0.25, { type: "sine", vol: 0.5, to: 40 });
    noise(0.12, { vol: 0.35, freq: 400, q: 0.7 });
    vibrate(40);
  },
  coin: () => {
    tone(988, 0.08, { type: "square", vol: 0.05 });
    tone(1319, 0.25, { type: "square", vol: 0.05, at: 0.08 });
  },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: "triangle", vol: 0.12, at: i * 0.11 })),
  fail: () => {
    tone(330, 0.3, { type: "sawtooth", vol: 0.08, to: 200 });
    tone(220, 0.5, { type: "sawtooth", vol: 0.08, at: 0.25, to: 110 });
    vibrate([80, 60, 120]);
  },
  scan: () => {
    for (let i = 0; i < 6; i++) tone(1200 + i * 150, 0.06, { type: "square", vol: 0.03, at: i * 0.12 });
  },
  tick: () => tone(1500, 0.03, { type: "square", vol: 0.04 }),
  hint: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.2, { type: "sine", vol: 0.07, at: i * 0.07 })),
  unlock: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.18, { type: "square", vol: 0.04, at: i * 0.08 })),
  pin: () => tone(1100, 0.06, { type: "triangle", vol: 0.08, to: 700 }),
  drum: (secs = 1.6) => {
    for (let t = 0; t < secs; t += 0.06) noise(0.05, { vol: 0.08 + (t / secs) * 0.12, at: t, freq: 220, q: 0.8 });
  },
  badge: () => {
    noise(0.3, { vol: 0.3, freq: 3000, q: 0.5 });
    tone(600, 0.4, { type: "triangle", vol: 0.08, to: 150 });
    vibrate([60, 40, 60]);
  },
};
