"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CaseView, levelConfig, QA, Topic } from "@/lib/types";
import { carefulnessFor, casePoints, HINT_COST, nextSkill } from "@/lib/scoring";
import Welcome from "./Welcome";
import CaseScreen from "./CaseScreen";
import ResultScreen, { AccuseResult } from "./ResultScreen";
import Loading from "./Loading";
import Briefing from "./Briefing";
import { detectTopic } from "@/lib/retrieval";
import { sfx } from "@/lib/sfx";
import { ACHIEVEMENTS, AchievementId, addXP, getAchievements, getXP, rankFor } from "@/lib/progress";
import { achieve, Confetti, CountUp, floatText, FxLayer, toast } from "./fx";
import type { PublicSuspect } from "@/lib/types";
import FeedbackSheet, { FeedbackCard } from "./Feedback";
import { countCase, feedbackGiven, track } from "@/lib/player";

export type Msg = {
  q: string;
  a: string;
  verdict: string;
  retrieved: string[];
  source: "ai" | "offline";
  scan?: "truth" | "lie";
  /** The player marked this answer as suspicious. */
  pinned?: boolean;
  /** Notebook row this answer belongs to: a topic, "clue:<id>", or "other". */
  topic: string;
};

export type ActiveCase = {
  view: CaseView;
  sealed: string;
  carefulness: number;
  questionsLeft: number;
  timeLeft: number | null;
  hintsUsed: number;
  hints: string[];
  transcripts: Record<string, Msg[]>;
  /** Written by the AI (false = a hand-written offline case). */
  aiCase?: boolean;
  /** When the player left the briefing, for playtest timing. */
  startedAt?: number;
};

type Run = {
  level: number;
  badges: number;
  score: number;
  skill: number;
  detectorLeft: number;
  seenTitles: string[];
  seenKeys: string[];
  solvedCases: number;
};

type Phase = "welcome" | "loading" | "briefing" | "playing" | "result" | "won" | "lost";

type CaseResponse = { view: CaseView; sealed: string; fallbackKey: string | null; carefulness: number };

const BEST_KEY = "alibi.bestScore";
/** The game in progress, kept for this browser tab so a reload or a stray back press doesn't lose it. */
const SAVE_KEY = "alibi.save";
const RESUMABLE: Phase[] = ["briefing", "playing", "result"];

const freshRun = (): Run => ({ level: 1, badges: 3, score: 0, skill: 0, detectorLeft: 1, seenTitles: [], seenKeys: [], solvedCases: 0 });

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

export default function Game() {
  const [phase, setPhase] = useState<Phase>("welcome");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [fbGiven, setFbGiven] = useState(false);
  const [run, setRun] = useState<Run>(freshRun);
  const [active, setActive] = useState<ActiveCase | null>(null);
  const [result, setResult] = useState<(AccuseResult & { points: ReturnType<typeof casePoints> | null }) | null>(null);
  const [best, setBest] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [debug, setDebug] = useState(false);
  const [loadingNote, setLoadingNote] = useState("");
  const prefetch = useRef<{ key: string; promise: Promise<CaseResponse> } | null>(null);
  const [verdict, setVerdict] = useState<{ suspect: PublicSuspect; outcome: null | "right" | "wrong" } | null>(null);
  const [gameStart, setGameStart] = useState<{ xp: number; achievements: AchievementId[] }>({ xp: 0, achievements: [] });

  useEffect(() => {
    // Reading browser-only state after mount (avoids a hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    setDebug(new URLSearchParams(window.location.search).has("debug"));
    setFbGiven(feedbackGiven());
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? "null");
      if (saved && RESUMABLE.includes(saved.phase) && saved.active) {
        setRun(saved.run);
        setActive(saved.active);
        setGameStart({ xp: getXP(), achievements: getAchievements() });
        setResult(saved.result ?? null);
        setPhase(saved.phase === "result" && !saved.result ? "playing" : saved.phase);
      }
    } catch {
      sessionStorage.removeItem(SAVE_KEY);
    }
  }, []);

  // Save progress whenever it changes; clear it once the game is over or abandoned.
  useEffect(() => {
    if (RESUMABLE.includes(phase) && active) sessionStorage.setItem(SAVE_KEY, JSON.stringify({ phase, run, active, result }));
    else if (phase !== "loading") sessionStorage.removeItem(SAVE_KEY);
  }, [phase, run, active, result]);

  // Phone/browser back button: keep one extra history entry while a game is on, and turn a
  // back press into an in-game "step back" (close a sheet, leave a chat, previous briefing step)
  // instead of leaving the page and losing the game.
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
    if (phase !== "welcome" && !window.history.state?.alibi) window.history.pushState({ alibi: true }, "");
  }, [phase]);
  useEffect(() => {
    const onPop = () => {
      if (phaseRef.current === "welcome") return;
      window.history.pushState({ alibi: true }, "");
      window.dispatchEvent(new Event("alibi:back"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const saveBest = useCallback((score: number) => {
    setBest((b) => {
      if (score > b) {
        localStorage.setItem(BEST_KEY, String(score));
        return score;
      }
      return b;
    });
  }, []);

  const requestCase = useCallback((r: Run, level: number): Promise<CaseResponse> => {
    const cfg = levelConfig(level);
    return post<CaseResponse>("/api/case", {
      level,
      carefulness: carefulnessFor(cfg, r.skill),
      avoidTitles: r.seenTitles,
      avoidKeys: r.seenKeys,
    });
  }, []);

  const openCase = useCallback(
    async (r: Run, level: number) => {
      const cfg = levelConfig(level);
      const key = `${level}:${r.skill}:${r.seenTitles.length}`;
      setPhase("loading");
      setError(null);
      const care = carefulnessFor(cfg, r.skill);
      setLoadingNote(
        care > cfg.baseCarefulness
          ? "You're sharp, so this culprit will be more careful."
          : care < cfg.baseCarefulness
            ? "This culprit is a little nervous. Watch for slip-ups."
            : "",
      );
      try {
        const promise = prefetch.current?.key === key ? prefetch.current.promise : requestCase(r, level);
        prefetch.current = null;
        const data = await promise;
        setRun({
          ...r,
          level,
          seenTitles: [...r.seenTitles, data.view.title].slice(-10),
          seenKeys: data.fallbackKey ? [...r.seenKeys, data.fallbackKey] : r.seenKeys,
        });
        setActive({
          view: data.view,
          sealed: data.sealed,
          carefulness: data.carefulness,
          questionsLeft: cfg.questions,
          timeLeft: cfg.timerSeconds,
          hintsUsed: 0,
          hints: [],
          transcripts: {},
          aiCase: !data.fallbackKey,
        });
        setPhase("briefing");
      } catch (e) {
        prefetch.current = null;
        setError(e instanceof Error ? e.message : "Could not open a case.");
      }
    },
    [requestCase],
  );

  const startGame = () => {
    setGameStart({ xp: getXP(), achievements: getAchievements() });
    const r = freshRun();
    setRun(r);
    setResult(null);
    openCase(r, 1);
  };

  // Level 3 countdown. Runs only while playing.
  const timing = phase === "playing" && active?.timeLeft != null && active.timeLeft > 0;
  useEffect(() => {
    if (!timing) return;
    const t = setInterval(() => {
      setActive((a) => (a && a.timeLeft != null ? { ...a, timeLeft: Math.max(0, a.timeLeft - 1) } : a));
    }, 1000);
    return () => clearInterval(t);
  }, [timing]);

  const ask = async (suspectId: string, question: string, topic?: Topic, clueId?: string) => {
    if (!active || active.questionsLeft <= 0) return;
    const row = topic ?? (clueId ? `clue:${clueId}` : detectTopic(question) ?? "other");
    const history: QA[] = (active.transcripts[suspectId] ?? []).map(({ q, a }) => ({ q, a }));
    setActive({ ...active, questionsLeft: active.questionsLeft - 1 });
    try {
      const data = await post<Omit<Msg, "q" | "a" | "topic"> & { reply: string }>("/api/ask", {
        sealed: active.sealed,
        suspectId,
        question,
        topic,
        history,
      });
      sfx.reply();
      achieve("first_question");
      const asked = new Set([...Object.keys(active.transcripts).filter((id) => active.transcripts[id].length), suspectId]);
      if (asked.size === active.view.suspects.length && active.view.suspects.length > 1) achieve("full_lineup");
      setActive((a) =>
        a
          ? {
              ...a,
              transcripts: {
                ...a.transcripts,
                [suspectId]: [
                  ...(a.transcripts[suspectId] ?? []),
                  { q: question, a: data.reply, verdict: data.verdict, retrieved: data.retrieved, source: data.source, topic: row },
                ],
              },
            }
          : a,
      );
    } catch (e) {
      // Give the question back if the answer never arrived.
      setActive((a) => (a ? { ...a, questionsLeft: a.questionsLeft + 1 } : a));
      throw e;
    }
  };

  const scanAnswer = async (suspectId: string) => {
    if (!active || run.detectorLeft <= 0) return;
    const msgs = active.transcripts[suspectId] ?? [];
    const last = msgs[msgs.length - 1];
    if (!last || last.scan) return;
    sfx.scan();
    const [data] = await Promise.all([
      post<{ truthful: boolean }>("/api/detector", { verdict: last.verdict }),
      new Promise((r) => setTimeout(r, 1300)),
    ]);
    sfx.stamp();
    if (data.truthful) toast("✅", "Truth", "The needle stayed still. That answer was honest.");
    else {
      sfx.fail();
      toast("🚨", "LIE DETECTED", "That answer was a lie. Who else can contradict it?", "bad");
      achieve("lie_spotted");
    }
    setRun((r) => ({ ...r, detectorLeft: r.detectorLeft - 1 }));
    setActive((a) => {
      if (!a) return a;
      const list = [...(a.transcripts[suspectId] ?? [])];
      list[list.length - 1] = { ...list[list.length - 1], scan: data.truthful ? "truth" : "lie" };
      return { ...a, transcripts: { ...a.transcripts, [suspectId]: list } };
    });
  };

  const togglePin = (suspectId: string, index: number) => {
    sfx.pin();
    setActive((a) => {
      if (!a) return a;
      const list = [...(a.transcripts[suspectId] ?? [])];
      list[index] = { ...list[index], pinned: !list[index].pinned };
      const next = { ...a, transcripts: { ...a.transcripts, [suspectId]: list } };
      const pins = Object.values(next.transcripts).flat().filter((m) => m.pinned).length;
      if (pins >= 3) achieve("pinboard");
      return next;
    });
  };

  const getHint = async () => {
    if (!active) return;
    const transcripts = Object.fromEntries(
      Object.entries(active.transcripts).map(([id, list]) => [id, list.map(({ q, a }) => ({ q, a }))]),
    );
    const data = await post<{ hint: string }>("/api/hint", { sealed: active.sealed, transcripts, hintsUsed: active.hintsUsed });
    setActive((a) => (a ? { ...a, hintsUsed: a.hintsUsed + 1, hints: [...a.hints, data.hint] } : a));
    setRun((r) => ({ ...r, score: Math.max(0, r.score - HINT_COST) }));
    sfx.hint();
    floatText(`−${HINT_COST}`, "#c2412d", 70);
    toast("💡", "Hint", data.hint);
  };

  const accuse = async (suspectId: string, clueId: string) => {
    if (!active) return;
    const cfg = levelConfig(run.level);
    const suspect = active.view.suspects.find((s) => s.id === suspectId)!;
    setVerdict({ suspect, outcome: null });
    sfx.drum(1.8);
    let res: AccuseResult;
    try {
      [res] = await Promise.all([
        post<AccuseResult>("/api/accuse", { sealed: active.sealed, suspectId, clueId }),
        new Promise((r) => setTimeout(r, 1900)),
      ]);
    } catch (e) {
      setVerdict(null);
      throw e;
    }
    setVerdict({ suspect, outcome: res.solved ? "right" : "wrong" });
    sfx.stamp();
    countCase();
    track("case", {
      level: cfg.level,
      title: active.view.title,
      solved: res.solved,
      culpritCorrect: res.culpritCorrect,
      clueCorrect: res.clueCorrect,
      questionsUsed: cfg.questions - active.questionsLeft,
      questionsMax: cfg.questions,
      hintsUsed: active.hintsUsed,
      secondsTaken: active.startedAt ? Math.min(7200, Math.round((Date.now() - active.startedAt) / 1000)) : 0,
      score: run.score + (res.solved ? casePoints(cfg, active.questionsLeft, active.timeLeft).total : 0),
      aiCase: active.aiCase !== false,
    });
    setTimeout(() => (res.solved ? sfx.success() : sfx.fail()), 250);
    if (!res.solved) setTimeout(() => sfx.badge(), 900);
    const points = res.solved ? casePoints(cfg, active.questionsLeft, active.timeLeft) : null;
    const skill = nextSkill(run.skill, {
      solved: res.solved,
      questionsUsedRatio: (cfg.questions - active.questionsLeft) / cfg.questions,
      hintsUsed: active.hintsUsed,
    });
    const next: Run = {
      ...run,
      skill,
      score: run.score + (points?.total ?? 0),
      badges: res.solved ? run.badges : run.badges - 1,
      solvedCases: run.solvedCases + (res.solved ? 1 : 0),
    };
    // Progress: XP for every case, achievements for how it was solved.
    const before = rankFor(getXP());
    const { after } = addXP(points ? points.total : 15);
    const rank = rankFor(after);
    if (res.solved) {
      achieve("first_solve");
      if (active.hintsUsed === 0) achieve("no_help");
      if (active.questionsLeft >= cfg.questions / 2) achieve("sharp_eye");
      if (cfg.level === 3 && (active.timeLeft ?? 0) >= 90) achieve("beat_clock");
      if (cfg.level === 3 && next.badges === 3) achieve("flawless");
    }
    setTimeout(() => {
      setVerdict(null);
      setRun(next);
      setResult({ ...res, points });
      setPhase("result");
      saveBest(next.score);
      if (rank.index > before.index) {
        sfx.unlock();
        toast(rank.icon, `Promoted: ${rank.name}!`, "Your detective rank went up.", "gold");
      }
    }, 2000);

    // Start writing the next case while the player reads the recap.
    const gameOver = next.badges <= 0 || (res.solved && run.level >= 3);
    if (!gameOver) {
      const nextLevel = res.solved ? run.level + 1 : run.level;
      const preview = { ...next, seenTitles: [...next.seenTitles] };
      prefetch.current = { key: `${nextLevel}:${next.skill}:${next.seenTitles.length}`, promise: requestCase(preview, nextLevel) };
      prefetch.current.promise.catch(() => {});
    }
  };

  const continueFromResult = () => {
    if (!result) return;
    if (run.badges <= 0) return setPhase("lost");
    if (result.solved && run.level >= 3) return setPhase("won");
    openCase(run, result.solved ? run.level + 1 : run.level);
  };

  return (
    <main className="grain mx-auto flex min-h-dvh w-full max-w-[460px] flex-col">
      <FxLayer />
      {verdict && <VerdictOverlay suspect={verdict.suspect} outcome={verdict.outcome} />}
      {feedbackOpen && (
        <FeedbackSheet
          onClose={() => {
            setFeedbackOpen(false);
            setFbGiven(feedbackGiven());
          }}
        />
      )}
      {phase === "welcome" && <Welcome best={best} onStart={startGame} onFeedback={() => setFeedbackOpen(true)} />}
      {phase === "loading" && (
        <Loading level={run.level} note={loadingNote} error={error} onRetry={() => openCase(run, run.level)} onQuit={() => setPhase("welcome")} />
      )}
      {phase === "briefing" && active && (
        <Briefing
          view={active.view}
          level={run.level}
          onStart={() => {
            setActive((a) => (a ? { ...a, startedAt: Date.now() } : a));
            setPhase("playing");
          }}
        />
      )}
      {phase === "playing" && active && (
        <CaseScreen
          key={active.view.id}
          level={run.level}
          firstGame={best === 0 && run.solvedCases === 0}
          badges={run.badges}
          score={run.score}
          detectorLeft={run.detectorLeft}
          active={active}
          debug={debug}
          onAsk={ask}
          onDetector={scanAnswer}
          onHint={getHint}
          onAccuse={accuse}
          onPin={togglePin}
          onQuit={() => setPhase("welcome")}
        />
      )}
      {phase === "result" && result && (
        <ResultScreen
          result={result}
          points={result.points}
          level={run.level}
          badges={run.badges}
          score={run.score}
          onContinue={continueFromResult}
          feedback={<FeedbackCard given={fbGiven} onOpen={() => setFeedbackOpen(true)} />}
        />
      )}
      {(phase === "won" || phase === "lost") && (
        <EndScreen
          won={phase === "won"}
          score={run.score}
          best={best}
          solved={run.solvedCases}
          xpStart={gameStart.xp}
          earned={getAchievements().filter((a) => !gameStart.achievements.includes(a))}
          onRestart={startGame}
          onHome={() => setPhase("welcome")}
          feedback={<FeedbackCard given={fbGiven} onOpen={() => setFeedbackOpen(true)} />}
        />
      )}
    </main>
  );
}

/** Full-screen spotlight on the accused, a drum roll, then the gavel. */
function VerdictOverlay({ suspect, outcome }: { suspect: PublicSuspect; outcome: null | "right" | "wrong" }) {
  return (
    <div className={`fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/90 px-6 text-center ${outcome === "wrong" ? "shake" : ""}`} role="alert">
      <div className="spot-open absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(224,164,58,0.28),transparent_45%)]" />
      {outcome === "right" && <Confetti count={90} />}
      <div className="relative font-type text-sm uppercase tracking-[0.3em] text-mute">{outcome ? "The verdict" : "You accuse…"}</div>
      <div className={`relative mt-4 text-8xl ${outcome ? "" : "drumroll"}`}>{suspect.avatar}</div>
      <div className="zoom-in relative mt-3 font-type text-3xl text-paper">{suspect.name}</div>
      <div className="relative mt-8 h-24">
        {outcome === null ? (
          <div className="flex items-center gap-2 font-type text-xl text-amber">
            <span className="gavel text-4xl" style={{ animationIterationCount: "infinite", animationDuration: "0.6s" }}>🔨</span>
            <span className="blink">Is it them?</span>
          </div>
        ) : (
          <div className={`thump stamp text-5xl ${outcome === "right" ? "text-leaf" : "text-stamp"}`}>{outcome === "right" ? "GUILTY!" : "NOT GUILTY"}</div>
        )}
      </div>
    </div>
  );
}

function EndScreen(props: {
  won: boolean;
  score: number;
  best: number;
  solved: number;
  xpStart: number;
  earned: AchievementId[];
  onRestart: () => void;
  onHome: () => void;
  feedback: React.ReactNode;
}) {
  const { won, score, best, solved, xpStart, earned } = props;
  const [xpNow] = useState(() => getXP());
  const startRank = rankFor(xpStart);
  const rank = rankFor(xpNow);
  const promoted = rank.index > startRank.index;
  useEffect(() => {
    if (won) sfx.success();
    else sfx.fail();
  }, [won]);
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-5 overflow-hidden px-6 py-10 text-center">
      <div className="spotlight" aria-hidden />
      {won && <Confetti count={120} />}
      <div className={`stamp thump relative text-4xl ${won ? "text-leaf" : "text-stamp"}`}>{won ? "CHIEF DETECTIVE" : "CASE CLOSED"}</div>
      <p className="rise relative max-w-xs text-paper/80" style={{ animationDelay: "0.3s" }}>
        {won
          ? "Three cases, three liars caught. The department is impressed."
          : `Out of badges. You solved ${solved} case${solved === 1 ? "" : "s"} before they took your badge.`}
      </p>
      <div className="deal paper relative w-full rounded-xl p-5 shadow-xl" style={{ animationDelay: "0.4s" }}>
        <div className="font-type text-sm uppercase tracking-widest text-stamp">Final score</div>
        <div className="font-type text-6xl"><CountUp to={score} ms={1400} delay={500} onTick={sfx.tick} /></div>
        <div className="mt-1 text-sm text-[#5a5046]">{score >= best && score > 0 ? "🏅 New best score!" : `Best: ${best}`}</div>
      </div>

      <div className="deal relative w-full rounded-2xl bg-ink-2 p-4 text-left ring-1 ring-amber/25" style={{ animationDelay: "0.6s" }}>
        <div className="flex items-center gap-3">
          <div className={`grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-amber to-[#8a5a14] text-2xl ${promoted ? "pop" : "bob"}`}>{rank.icon}</div>
          <div className="flex-1">
            <div className="flex justify-between font-type text-paper">
              <span>{promoted ? `Promoted to ${rank.name}!` : rank.name}</span>
              <span className="text-amber">+{xpNow - xpStart} XP</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-ink-3">
              <div
                className="fill-bar h-full rounded-full bg-gradient-to-r from-amber to-[#f5c96a]"
                style={{ "--from": promoted ? "0%" : `${startRank.pct}%`, "--to": `${rank.pct}%` } as React.CSSProperties}
              />
            </div>
            <div className="mt-1 text-[11px] text-mute">{rank.next ? `${rank.next.xp - xpNow} XP to ${rank.next.name}` : "Max rank reached"}</div>
          </div>
        </div>
        {earned.length > 0 && (
          <div className="mt-3 border-t border-ink-3 pt-3">
            <div className="text-xs uppercase tracking-widest text-mute">New achievements</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {earned.map((id, i) => (
                <span key={id} className="zoom-in rounded-full bg-amber/15 px-3 py-1 text-sm text-paper ring-1 ring-amber/40" style={{ animationDelay: `${0.9 + i * 0.15}s` }}>
                  {ACHIEVEMENTS[id].icon} {ACHIEVEMENTS[id].name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <button onClick={() => { sfx.stamp(); props.onRestart(); }} className="shine glow press relative w-full rounded-2xl bg-amber py-4 font-type text-xl text-ink">
        🔎 New game
      </button>
      <div className="w-full">{props.feedback}</div>
      <button onClick={props.onHome} className="relative text-sm text-mute underline">Back to start</button>
    </div>
  );
}
