"use client";

import { useEffect, useRef, useState } from "react";
import { isMuted, setMuted, sfx } from "@/lib/sfx";
import { ACHIEVEMENTS, AchievementId, unlock } from "@/lib/progress";

/* ---------- Event bus: any component can fire a toast or floating text ---------- */

type ToastMsg = { id: number; icon: string; title: string; body?: string; tone: "gold" | "info" | "bad" };
type FloatMsg = { id: number; text: string; color: string; y: number };
let seq = 0;

export function toast(icon: string, title: string, body?: string, tone: ToastMsg["tone"] = "info") {
  window.dispatchEvent(new CustomEvent("alibi:toast", { detail: { id: ++seq, icon, title, body, tone } }));
}

export function floatText(text: string, color = "#e0a43a", y = 90) {
  window.dispatchEvent(new CustomEvent("alibi:float", { detail: { id: ++seq, text, color, y } }));
}

/** Unlock an achievement; shows a gold toast with a jingle the first time. */
let nextAchievementAt = 0;
export function achieve(id: AchievementId) {
  if (!unlock(id)) return;
  const a = ACHIEVEMENTS[id];
  // Several at once (e.g. on a solve) come in one after another, not in a pile.
  const now = Date.now();
  const wait = Math.max(0, nextAchievementAt - now);
  nextAchievementAt = now + wait + 1100;
  setTimeout(() => {
    sfx.unlock();
    toast(a.icon, `Achievement: ${a.name}`, a.desc, "gold");
  }, wait);
}

export function FxLayer() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [floats, setFloats] = useState<FloatMsg[]>([]);
  useEffect(() => {
    const onToast = (e: Event) => {
      const t = (e as CustomEvent<ToastMsg>).detail;
      setToasts((l) => [...l.slice(-2), t]);
      setTimeout(() => setToasts((l) => l.filter((x) => x.id !== t.id)), 2800);
    };
    const onFloat = (e: Event) => {
      const f = (e as CustomEvent<FloatMsg>).detail;
      setFloats((l) => [...l, f]);
      setTimeout(() => setFloats((l) => l.filter((x) => x.id !== f.id)), 1500);
    };
    window.addEventListener("alibi:toast", onToast);
    window.addEventListener("alibi:float", onFloat);
    return () => {
      window.removeEventListener("alibi:toast", onToast);
      window.removeEventListener("alibi:float", onFloat);
    };
  }, []);
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-2 z-[75] mx-auto flex max-w-[440px] flex-col gap-2 px-3" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-in flex items-center gap-3 rounded-2xl px-4 py-3 shadow-2xl ${
              t.tone === "gold"
                ? "bg-gradient-to-r from-amber to-[#f5c96a] text-ink ring-2 ring-[#fff3]"
                : t.tone === "bad"
                  ? "bg-stamp text-paper"
                  : "bg-paper text-ink"
            }`}
          >
            <span className="wobble text-2xl">{t.icon}</span>
            <div className="min-w-0">
              <div className="font-type text-[15px] leading-tight">{t.title}</div>
              {t.body && <div className="text-xs opacity-80">{t.body}</div>}
            </div>
          </div>
        ))}
      </div>
      {floats.map((f) => (
        <div key={f.id} className="float-up font-type text-3xl drop-shadow-lg" style={{ top: f.y, color: f.color }}>
          {f.text}
        </div>
      ))}
    </>
  );
}

/* ---------- Confetti burst ---------- */

const COLORS = ["#e0a43a", "#f3ead7", "#4f9a68", "#c2412d", "#f5c96a", "#7fb3ff"];

export function Confetti({ count = 70 }: { count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      i,
      left: Math.random() * 100,
      color: COLORS[i % COLORS.length],
      dx: `${(Math.random() - 0.5) * 200}px`,
      rot: `${(Math.random() - 0.5) * 1440}deg`,
      dur: `${2 + Math.random() * 1.8}s`,
      delay: `${Math.random() * 0.4}s`,
      round: Math.random() > 0.6,
    })),
  );
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOn(false), 4500);
    return () => clearTimeout(t);
  }, []);
  if (!on) return null;
  return (
    <div aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.i}
          className="confetti"
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              borderRadius: p.round ? "50%" : "2px",
              animationDelay: p.delay,
              "--dx": p.dx,
              "--rot": p.rot,
              "--dur": p.dur,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ---------- Numbers that count up ---------- */

export function CountUp({ to, from = 0, ms = 900, delay = 0, onTick }: { to: number; from?: number; ms?: number; delay?: number; onTick?: () => void }) {
  const [v, setV] = useState(from);
  const tickRef = useRef(onTick);
  useEffect(() => {
    tickRef.current = onTick;
  });
  useEffect(() => {
    let raf = 0;
    let last = from;
    const start = performance.now() + delay;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      const eased = 1 - Math.pow(1 - p, 3);
      const n = Math.round(from + (to - from) * eased);
      if (n !== last && p > 0) {
        last = n;
        tickRef.current?.();
      }
      setV(n);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, from, ms, delay]);
  return <>{v}</>;
}

/* ---------- Typewriter reveal for suspect answers ---------- */

export function Typewriter({ text, speed = 18, onDone }: { text: string; speed?: number; onDone?: () => void }) {
  const [n, setN] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    if (n >= text.length) {
      doneRef.current?.();
      return;
    }
    const t = setTimeout(() => {
      setN((x) => Math.min(text.length, x + 2));
      if (n % 6 === 0) sfx.key();
    }, speed);
    return () => clearTimeout(t);
  }, [n, text, speed]);
  return (
    <span onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="blink">▍</span>}
    </span>
  );
}

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="typing">
      <span className="typing-dot" />
      <span className="typing-dot" style={{ animationDelay: "0.15s" }} />
      <span className="typing-dot" style={{ animationDelay: "0.3s" }} />
    </span>
  );
}

/* ---------- Mute toggle ---------- */

export function MuteButton({ className = "" }: { className?: string }) {
  const [m, setM] = useState(false);
  useEffect(() => {
    // Browser-only setting, read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setM(isMuted());
  }, []);
  return (
    <button
      onClick={() => {
        setMuted(!m);
        setM(!m);
        if (m) sfx.tap();
      }}
      className={`press text-lg ${className}`}
      aria-label={m ? "Turn sound on" : "Turn sound off"}
    >
      {m ? "🔇" : "🔊"}
    </button>
  );
}

/* ---------- Floating dust for atmospheric screens ---------- */

export function Dust({ count = 14 }: { count?: number }) {
  // Deterministic "random" so server and browser render the same thing.
  const r = (i: number, k: number) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const specks = Array.from({ length: count }, (_, i) => ({
    i,
    left: Math.round(r(i, 1) * 1000) / 10,
    top: Math.round(60 + r(i, 2) * 50),
    dur: Math.round(10 + r(i, 3) * 14),
    delay: -Math.round(r(i, 4) * 20),
    size: Math.round(1 + r(i, 5) * 3),
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {specks.map((s) => (
        <span
          key={s.i}
          className="dust"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }}
        />
      ))}
    </div>
  );
}
