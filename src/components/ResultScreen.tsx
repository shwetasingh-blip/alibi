"use client";

import { levelConfig } from "@/lib/types";
import { sfx } from "@/lib/sfx";
import { Confetti, CountUp } from "./fx";

export type AccuseResult = {
  solved: boolean;
  culpritCorrect: boolean;
  clueCorrect: boolean;
  culprit: { id: string; name: string; avatar: string };
  proofClueIds: string[];
  explanation: string;
  clues: { id: string; title: string; explanation: string; proof: boolean }[];
  liars: { name: string; culprit: boolean; secret: string | null }[];
};

type Props = {
  result: AccuseResult;
  points: { base: number; questions: number; time: number; total: number } | null;
  level: number;
  badges: number;
  score: number;
  onContinue: () => void;
  feedback: React.ReactNode;
};

export default function ResultScreen({ result, points, level, badges, score, onContinue, feedback }: Props) {
  const cfg = levelConfig(level);
  const gameOver = badges <= 0;
  const finished = result.solved && level >= 3;

  const verdict = result.solved
    ? "You caught the liar."
    : result.culpritCorrect
      ? "Right suspect, but that clue doesn't prove it. The case collapsed in court."
      : `Wrong person. The real culprit was ${result.culprit.name}.`;

  return (
    <div className="relative flex flex-1 flex-col gap-5 overflow-hidden px-5 pb-8 pt-10">
      {result.solved && <div className="spotlight" aria-hidden />}
      {result.solved && <Confetti />}
      <div className="relative text-center">
        <div className={`stamp thump text-5xl ${result.solved ? "text-leaf" : "text-stamp"}`}>{result.solved ? "SOLVED" : "WRONG"}</div>
        <p className="rise mt-4 text-paper/85" style={{ animationDelay: "0.3s" }}>{verdict}</p>
      </div>

      {points ? (
        <section className="deal relative rounded-xl bg-ink-2 p-4 ring-1 ring-amber/30" style={{ animationDelay: "0.4s" }}>
          <Row label="🔓 Case solved" value={points.base} delay={600} />
          <Row label="❓ Unused questions" value={points.questions} delay={1100} />
          {cfg.timerSeconds ? <Row label="⏱ Time bonus" value={points.time} delay={1600} /> : null}
          <div className="mt-2 flex items-center justify-between border-t border-ink-3 pt-2 font-type text-amber">
            <span className="text-2xl">+<CountUp to={points.total} delay={cfg.timerSeconds ? 2000 : 1500} ms={700} /></span>
            <span className="text-lg">Total ⭐ <CountUp from={score - points.total} to={score} delay={cfg.timerSeconds ? 2000 : 1500} ms={900} onTick={sfx.tick} /></span>
          </div>
        </section>
      ) : (
        <section className="deal relative rounded-xl bg-stamp/15 p-4 text-center ring-1 ring-stamp/40" style={{ animationDelay: "0.3s" }}>
          <div className="text-3xl">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`inline-block ${i === badges ? "shake opacity-20 grayscale transition-all delay-700 duration-500" : i < badges ? "" : "opacity-20 grayscale"}`}>🛡️</span>
            ))}
          </div>
          <div className="float-up font-type text-2xl text-stamp" style={{ top: 120, animationDelay: "0.6s", opacity: 0 }}>−1 🛡️</div>
          <p className="mt-1 text-sm">{gameOver ? "That was your last badge." : `You lost a badge. ${badges} left.`}</p>
        </section>
      )}

      <section className="flip-in paper relative rounded-xl p-4 shadow-xl" style={{ animationDelay: "0.8s" }}>
        <span className="thump stamp absolute right-3 top-3 text-xs text-stamp" style={{ animationDelay: "1.3s" }}>GUILTY</span>
        <div className="flex items-center gap-3">
          <span className="text-5xl">{result.culprit.avatar}</span>
          <div>
            <div className="font-type text-xs uppercase tracking-widest text-stamp">The culprit</div>
            <div className="font-type text-xl">{result.culprit.name}</div>
          </div>
        </div>
        <p className="mt-3 text-[15px]">{result.explanation}</p>

        <h3 className="mt-4 font-type text-sm uppercase tracking-widest">The evidence</h3>
        <ul className="mt-2 space-y-2 text-sm">
          {result.clues.map((c) => (
            <li key={c.id}>
              <b>{c.proof ? "✅" : "🐟"} {c.title}:</b> {c.explanation}
            </li>
          ))}
        </ul>
        {result.liars.some((l) => !l.culprit) && (
          <>
            <h3 className="mt-4 font-type text-sm uppercase tracking-widest">Also lying</h3>
            {result.liars.filter((l) => !l.culprit).map((l) => (
              <p key={l.name} className="mt-1 text-sm"><b>{l.name}:</b> {l.secret}</p>
            ))}
          </>
        )}
      </section>

      {feedback}

      <button onClick={() => { sfx.paper(); onContinue(); }} className="shine glow press sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] rounded-xl bg-amber py-4 font-type text-xl text-ink shadow-xl shadow-black/50 active:scale-[0.98]">
        {gameOver ? "See final score" : finished ? "Finish" : result.solved ? `Next case: Level ${level + 1}` : "Try a new case"}
      </button>
    </div>
  );
}

function Row({ label, value, delay }: { label: string; value: number; delay: number }) {
  return (
    <div className="slide-in flex justify-between py-0.5 text-[15px] text-paper/85" style={{ animationDelay: `${delay}ms` }}>
      <span>{label}</span>
      <span className="font-type text-amber">
        +<CountUp to={value} delay={delay} ms={450} onTick={sfx.key} />
      </span>
    </div>
  );
}
