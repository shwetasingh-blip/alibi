"use client";

import { useState } from "react";
import { sfx } from "@/lib/sfx";
import { casesPlayed, markFeedbackGiven, track } from "@/lib/player";
import { Confetti } from "./fx";

type Clarity = "clear" | "somewhat" | "confusing";
type Again = "yes" | "maybe" | "no";

const FUN = ["😴", "😐", "🙂", "😄", "🤩"];

/** A 30-second playtest form: two taps, two choices, two optional comments. */
export default function FeedbackSheet({ onClose }: { onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [fun, setFun] = useState(0);
  const [clarity, setClarity] = useState<Clarity | null>(null);
  const [again, setAgain] = useState<Again | null>(null);
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [state, setState] = useState<"form" | "sending" | "done" | "error">("form");
  const ready = rating > 0 && fun > 0 && clarity && again;

  const send = async () => {
    if (!ready) return;
    setState("sending");
    const ok = await track("feedback", { rating, fun, clarity, playAgain: again, liked, improve, casesPlayed: casesPlayed() });
    if (ok) {
      markFeedbackGiven();
      sfx.success();
      setState("done");
    } else {
      sfx.fail();
      setState("error");
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm" role="dialog" aria-modal aria-label="Feedback">
      <div className="paper rise relative max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
        <button onClick={onClose} className="absolute right-4 top-3 text-2xl text-[#5a5046]" aria-label="Close">×</button>
        {state === "done" ? (
          <div className="relative py-8 text-center">
            <Confetti count={60} />
            <div className="thump stamp text-4xl text-leaf">THANK YOU</div>
            <p className="mt-4 text-[15px]">Your report is on file, detective. It goes straight into the next version.</p>
            <button onClick={onClose} className="press mt-6 w-full rounded-xl bg-[#2b2620] py-3 font-type text-lg text-paper">Back to the game</button>
          </div>
        ) : (
          <>
            <div className="font-type text-xs uppercase tracking-widest text-stamp">Playtest report</div>
            <h2 className="font-type text-2xl">How was Alibi?</h2>
            <p className="text-sm text-[#5a5046]">30 seconds. Honest answers help most.</p>

            <Label>Overall rating</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => { sfx.tap(); setRating(n); }} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={`press text-4xl transition ${n <= rating ? "pop" : "opacity-30 grayscale"}`}>⭐</button>
              ))}
            </div>

            <Label>How fun was it?</Label>
            <div className="flex justify-between">
              {FUN.map((e, i) => (
                <button key={e} onClick={() => { sfx.tap(); setFun(i + 1); }} aria-label={`Fun ${i + 1} of 5`} className={`press grid h-12 w-12 place-items-center rounded-full text-3xl transition ${fun === i + 1 ? "bg-amber/40 ring-2 ring-amber" : "opacity-60"}`}>{e}</button>
              ))}
            </div>

            <Label>Was it clear what to do?</Label>
            <Choices value={clarity} onChange={setClarity} options={[["clear", "Clear"], ["somewhat", "Somewhat"], ["confusing", "Confusing"]]} />

            <Label>Would you play again?</Label>
            <Choices value={again} onChange={setAgain} options={[["yes", "Yes"], ["maybe", "Maybe"], ["no", "No"]]} />

            <Label>Best moment? <span className="font-sans normal-case tracking-normal text-[#7a6f62]">(optional)</span></Label>
            <textarea value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={600} rows={2} placeholder="e.g. catching the lie about the time" className="w-full rounded-lg bg-paper-2 p-3 text-[15px] outline-none ring-1 ring-[#cbbd9f] focus:ring-2 focus:ring-amber" />

            <Label>What confused you or should change? <span className="font-sans normal-case tracking-normal text-[#7a6f62]">(optional)</span></Label>
            <textarea value={improve} onChange={(e) => setImprove(e.target.value)} maxLength={600} rows={2} placeholder="e.g. I didn't know which clue to pick" className="w-full rounded-lg bg-paper-2 p-3 text-[15px] outline-none ring-1 ring-[#cbbd9f] focus:ring-2 focus:ring-amber" />

            {state === "error" && <p className="mt-3 text-sm text-stamp">Couldn&apos;t send that. Check your connection and try again.</p>}
            <button onClick={send} disabled={!ready || state === "sending"} className="press mt-5 w-full rounded-xl bg-stamp py-4 font-type text-xl text-paper disabled:opacity-40">
              {state === "sending" ? "Filing report…" : ready ? "📨 Send report" : "Answer the 4 quick ones"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 mt-5 font-type text-sm uppercase tracking-widest text-[#2b2620]">{children}</div>;
}

function Choices<T extends string>({ value, onChange, options }: { value: T | null; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => { sfx.tap(); onChange(v); }} className={`press rounded-lg py-2.5 text-[15px] transition ${value === v ? "bg-[#2b2620] text-paper" : "bg-paper-2 ring-1 ring-[#cbbd9f]"}`}>{label}</button>
      ))}
    </div>
  );
}

/** The nudge card shown after a case and at the end of a game. */
export function FeedbackCard({ onOpen, given }: { onOpen: () => void; given: boolean }) {
  if (given) {
    return <p className="relative text-center text-xs text-mute">✅ Thanks for your playtest report. <button onClick={onOpen} className="underline">Send another</button></p>;
  }
  return (
    <button onClick={() => { sfx.paper(); onOpen(); }} className="deal press relative flex w-full items-center gap-3 rounded-2xl bg-ink-2 p-4 text-left ring-1 ring-amber/40" style={{ animationDelay: "1s" }}>
      <span className="bob text-3xl">🗣️</span>
      <span className="flex-1">
        <span className="block font-type text-paper">Rate Alibi: 30 seconds</span>
        <span className="block text-xs text-mute">You&apos;re one of our first players. Tell us what to fix.</span>
      </span>
      <span className="text-amber">›</span>
    </button>
  );
}
