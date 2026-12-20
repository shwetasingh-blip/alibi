"use client";

import { useEffect, useState } from "react";
import { CaseView, levelConfig } from "@/lib/types";
import { sfx } from "@/lib/sfx";

/**
 * Shown before every case, in three short steps, so a new player knows
 * what happened, who to talk to, and what evidence they hold before the clock starts.
 */
export default function Briefing({ view, level, onStart }: { view: CaseView; level: number; onStart: () => void }) {
  const cfg = levelConfig(level);
  const [step, setStep] = useState(0);
  // Phone back button: previous briefing step.
  useEffect(() => {
    const onBack = () => setStep((n) => Math.max(0, n - 1));
    window.addEventListener("alibi:back", onBack);
    return () => window.removeEventListener("alibi:back", onBack);
  }, []);
  const steps = ["What happened", "The suspects", "Your evidence"];
  const last = step === steps.length - 1;

  return (
    <div className="flex min-h-dvh flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
      <div className="flex items-center justify-between">
        <span className="font-type text-sm uppercase tracking-widest text-amber">
          L{cfg.level} · {cfg.name} · Briefing
        </span>
        <span className="text-xs text-mute">Step {step + 1} of {steps.length}</span>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {steps.map((s, i) => (
          <div key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-ink-3">
            <div className={`h-full rounded-full bg-amber transition-all duration-500 ${i <= step ? "w-full" : "w-0"}`} />
          </div>
        ))}
      </div>

      <h1 key={`h${step}`} className="slide-in mt-5 font-type text-2xl text-paper">{steps[step]}</h1>

      <div key={step} className="mt-4 flex-1">
        {step === 0 && (
          <div className="flip-in paper relative rounded-xl p-5 shadow-xl">
            <span className="thump stamp absolute -right-1 top-3 text-xs text-stamp" style={{ animationDelay: "0.5s" }}>CONFIDENTIAL</span>
            <div className="font-type text-xs uppercase tracking-widest text-stamp">Case file</div>
            <h2 className="mt-1 font-type text-2xl leading-tight">{view.title}</h2>
            <p className="mt-3 text-[16px] leading-relaxed">{view.crime}</p>
            <dl className="mt-4 grid gap-2 text-[15px]">
              <Fact icon="🎯" label="What's missing" value={view.item} />
              <Fact icon="🕒" label="When" value={`Around ${view.timeOfCrime}`} />
              <Fact icon="📍" label="Where" value={view.setting} />
            </dl>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-2">
            <p className="mb-1 text-sm text-paper/75">
              {view.suspects.length} people were around. <b className="text-paper">One of them did it and will lie to you.</b> Here is what each one says:
            </p>
            {view.suspects.map((s, i) => (
              <div
                key={s.id}
                className="deal flex items-start gap-3 rounded-xl bg-ink-2 p-3 ring-1 ring-ink-3"
                style={{ animationDelay: `${0.1 + i * 0.15}s`, "--tilt": i % 2 ? "5deg" : "-5deg" } as React.CSSProperties}
              >
                <span className="bob text-3xl" style={{ animationDelay: `${i * 0.4}s` }}>{s.avatar}</span>
                <div>
                  <div className="font-type text-paper">{s.name}</div>
                  <div className="text-xs text-mute">{s.role}</div>
                  <p className="mt-1 text-sm italic text-paper/80">&ldquo;{s.opening}&rdquo;</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-2">
            <p className="mb-1 text-sm text-paper/75">
              You hold these clues. <b className="text-paper">At least one of them breaks the culprit&rsquo;s story.</b> Some are red herrings.
            </p>
            {view.clues.map((c, i) => (
              <div
                key={c.id}
                className="deal relative rounded-xl bg-ink-2 p-3 ring-1 ring-ink-3"
                style={{ animationDelay: `${0.1 + i * 0.15}s`, "--tilt": i % 2 ? "6deg" : "-6deg", "--tilt-end": i % 2 ? "0.6deg" : "-0.6deg" } as React.CSSProperties}
              >
                <span className="absolute -top-2 right-4 text-lg">📌</span>
                <div className="font-type text-paper">📎 {c.title}</div>
                <div className="mt-1 text-sm text-paper/75">{c.detail}</div>
              </div>
            ))}
            <div className="deal paper mt-3 rounded-xl p-4" style={{ animationDelay: `${0.2 + view.clues.length * 0.15}s` }}>
              <div className="font-type text-xs uppercase tracking-widest text-stamp">Your mission</div>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15px]">
                <li>Question the suspects. You have <b>{cfg.questions} questions</b>{cfg.timerSeconds ? <> and <b>{cfg.timerSeconds / 60} minutes</b></> : null}.</li>
                <li>Find a story that doesn&rsquo;t match a clue or another suspect.</li>
                <li>Accuse the liar and pick the clue that proves it.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex gap-3">
        {step > 0 && (
          <button onClick={() => { sfx.whoosh(); setStep(step - 1); }} className="press rounded-xl bg-ink-3 px-5 py-4 font-type text-paper">
            Back
          </button>
        )}
        <button
          onClick={() => {
            if (last) {
              sfx.stamp();
              onStart();
            } else {
              sfx.paper();
              setStep(step + 1);
            }
          }}
          className={`press flex-1 rounded-xl bg-amber py-4 font-type text-lg text-ink shadow-lg ${last ? "shine glow" : ""}`}
        >
          {last ? (cfg.timerSeconds ? "🎙️ Start questioning (timer starts)" : "🎙️ Start questioning") : "Next →"}
        </button>
      </div>
    </div>
  );
}

function Fact({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex gap-3 rounded-lg bg-paper-2 px-3 py-2">
      <span>{icon}</span>
      <div>
        <dt className="text-xs uppercase tracking-wider text-[#5a5046]">{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  );
}
