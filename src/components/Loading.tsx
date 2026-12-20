"use client";

import { useEffect, useState } from "react";
import { levelConfig } from "@/lib/types";
import { Dust } from "./fx";

const TIPS = [
  "Liars keep their story vague. Ask for exact times.",
  "Ask two suspects the same question, then compare.",
  "A clue that points at someone isn't always proof. Red herrings exist.",
  "Pin 📌 any answer that feels off. Pins show up in your Notes.",
  "Unused questions are worth +10 each. Solve early.",
  "The Lie Detector works once per game. Save it for the big moment.",
];

const STEPS = [
  "Writing the crime…",
  "Casting the suspects…",
  "Building the timeline…",
  "Planting the clues…",
  "Checking the case is solvable…",
  "Briefing the liar…",
];

export default function Loading(props: { level: number; note: string; error: string | null; onRetry: () => void; onQuit: () => void }) {
  const cfg = levelConfig(props.level);
  const [step, setStep] = useState(0);
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2600);
    const u = setInterval(() => setTip((n) => n + 1), 4000);
    // Random first tip, picked after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTip(Math.floor(Math.random() * TIPS.length));
    return () => {
      clearInterval(t);
      clearInterval(u);
    };
  }, []);

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-6 overflow-hidden px-6 text-center">
      <div className="spotlight" aria-hidden />
      <Dust count={10} />
      <div className="rise font-type text-sm uppercase tracking-[0.3em] text-mute">Level {cfg.level}</div>
      <div className="thump stamp text-4xl text-amber">{cfg.name.toUpperCase()}</div>
      <div className="text-sm text-paper/70">
        {cfg.suspects} suspects · {cfg.questions} questions{cfg.timerSeconds ? ` · ${cfg.timerSeconds / 60}:00 timer` : ""}
      </div>
      {props.error ? (
        <div className="paper w-full rounded-xl p-5 text-left">
          <p className="font-type text-stamp">The case file got lost in the post.</p>
          <p className="mt-1 text-sm">{props.error}</p>
          <div className="mt-4 flex gap-3">
            <button onClick={props.onRetry} className="flex-1 rounded-lg bg-ink py-3 font-type text-paper">Try again</button>
            <button onClick={props.onQuit} className="flex-1 rounded-lg border border-ink py-3 font-type">Quit</button>
          </div>
        </div>
      ) : (
        <>
          {/* A case folder filling up with pages as the AI writes */}
          <div className="relative h-28 w-40">
            {STEPS.slice(0, step + 1).map((_, i) => (
              <div
                key={i}
                className="deal paper absolute inset-x-3 top-2 h-20 rounded-md shadow-lg"
                style={{ transform: `rotate(${(i % 2 ? 1 : -1) * (2 + i)}deg)`, "--tilt": `${(i % 2 ? 1 : -1) * 12}deg`, "--tilt-end": `${(i % 2 ? 1 : -1) * (2 + i)}deg` } as React.CSSProperties}
              >
                <div className="mx-3 mt-3 h-1.5 w-2/3 rounded bg-[#5a5046]/30" />
                <div className="mx-3 mt-2 h-1.5 w-1/2 rounded bg-[#5a5046]/20" />
                <div className="mx-3 mt-2 h-1.5 w-3/4 rounded bg-[#5a5046]/20" />
              </div>
            ))}
            <span className="bob absolute -right-2 -top-3 text-4xl">🔍</span>
          </div>
          <div className="h-6 font-type text-amber" aria-live="polite">
            <span key={step} className="slide-in inline-block">{STEPS[step]}</span>
            <span className="blink">▍</span>
          </div>
          <div className="h-1.5 w-56 overflow-hidden rounded-full bg-ink-3">
            <div className="h-full rounded-full bg-amber transition-all duration-700" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
          {props.note && <p className="max-w-xs text-sm text-paper/80">{props.note}</p>}
          <p key={tip} className="rise max-w-xs rounded-xl bg-ink-2 px-4 py-3 text-sm text-paper/80 ring-1 ring-ink-3">
            <span className="font-type text-amber">Detective tip: </span>
            {TIPS[tip % TIPS.length]}
          </p>
        </>
      )}
    </div>
  );
}
