"use client";

import { useEffect, useRef, useState } from "react";
import { CaseView, levelConfig, PublicSuspect, Topic, TOPIC_LABELS } from "@/lib/types";
import { HINT_COST } from "@/lib/scoring";
import type { ActiveCase, Msg } from "./Game";
import { sfx } from "@/lib/sfx";
import { MuteButton, TypingDots, Typewriter } from "./fx";

/** Cosmetic interrogation pressure: rises with every question you put to a suspect. */
const PRESSURE = [
  { label: "Calm", face: "😌", color: "bg-leaf" },
  { label: "Uneasy", face: "😐", color: "bg-amber" },
  { label: "Sweating", face: "😰", color: "bg-[#e07b3a]" },
  { label: "Cracking", face: "🥵", color: "bg-stamp" },
];
const pressureFor = (n: number) => PRESSURE[n === 0 ? 0 : n <= 1 ? 1 : n <= 3 ? 2 : 3];

type Props = {
  level: number;
  firstGame: boolean;
  badges: number;
  score: number;
  detectorLeft: number;
  active: ActiveCase;
  debug: boolean;
  onAsk: (suspectId: string, question: string, topic?: Topic, clueId?: string) => Promise<void>;
  onDetector: (suspectId: string) => Promise<void>;
  onHint: () => Promise<void>;
  onAccuse: (suspectId: string, clueId: string) => Promise<void>;
  onPin: (suspectId: string, index: number) => void;
  onQuit: () => void;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const first = (name: string) => name.split(" ")[0];

export default function CaseScreen(props: Props) {
  const { active, level } = props;
  const cfg = levelConfig(level);
  const view = active.view;
  const [tab, setTab] = useState<string>("file");
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState<"" | "hint" | "scan">("");
  const [error, setError] = useState<string | null>(null);
  const [accusing, setAccusing] = useState(false);
  const [showCase, setShowCase] = useState(false);
  const [picking, setPicking] = useState(false);
  const [guideOff, setGuideOff] = useState(false);
  const [draft, setDraft] = useState("");
  /** The answer currently being typed out (`suspectId:index`). */
  const [typing, setTyping] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const suspect = view.suspects.find((s) => s.id === tab);
  const messages = suspect ? active.transcripts[suspect.id] ?? [] : [];
  const totalAsked = Object.values(active.transcripts).reduce((n, l) => n + l.length, 0);
  const outOfQuestions = active.questionsLeft <= 0;
  const outOfTime = active.timeLeft === 0;
  const forced = (outOfQuestions && !pending) || outOfTime;
  const locked = pending || outOfQuestions || outOfTime;

  // Chat: keep the latest answer in view. Other tabs: start at the top.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const chat = !!view.suspects.find((s) => s.id === tab);
    el.scrollTo({ top: chat ? el.scrollHeight : 0, behavior: chat ? "smooth" : "auto" });
  }, [messages.length, pending, tab, view.suspects]);

  // Last 10 seconds: a clock tick every second.
  useEffect(() => {
    if (active.timeLeft != null && active.timeLeft > 0 && active.timeLeft <= 10) sfx.tick();
  }, [active.timeLeft]);

  // The phone/browser back button (Game turns it into an "alibi:back" event) steps back inside the game.
  useEffect(() => {
    const onBack = () => {
      if (picking) return setPicking(false);
      if (showCase) return setShowCase(false);
      if (accusing) return setAccusing(false);
      if (tab !== "file") return setTab("file");
      if (confirm("Quit this game? Your progress will be lost.")) props.onQuit();
    };
    window.addEventListener("alibi:back", onBack);
    return () => window.removeEventListener("alibi:back", onBack);
  }, [picking, showCase, accusing, tab, props]);

  const ask = async (question: string, topic?: Topic, clueId?: string) => {
    if (!suspect || locked) return;
    setPending(true);
    setError(null);
    sfx.send();
    const idx = messages.length;
    try {
      await props.onAsk(suspect.id, question, topic, clueId);
      setTyping(`${suspect.id}:${idx}`);
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The suspect didn't answer. Try again.");
    } finally {
      setPending(false);
    }
  };

  const run = async (kind: "hint" | "scan", fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  };

  const last = messages[messages.length - 1];
  const askedTopics = new Set(messages.map((m) => m.topic));
  const canScan = props.detectorLeft > 0 && !!last && !last.scan && !busy;

  // Step-by-step guidance for new players (Level 1, or anyone who hasn't finished a case yet).
  const guide = (() => {
    if (guideOff || !(level === 1 || props.firstGame)) return null;
    if (tab === "notes") return "🔎 Two answers that can't both be true? Tap ⚖️ Accuse.";
    if (suspect && messages.length === 0) return "👇 Tap a question below or type your own. Questions are shared, so switch suspects anytime.";
    if (suspect && totalAsked >= 5) return "Spotted a lie? Tap ⚖️ Accuse and pick the clue that proves it.";
    if (suspect && totalAsked >= 2) return "📒 Open Notes to see everyone's answers side by side.";
    if (suspect) return "Now ask someone else the same thing (🔁 Switch) and compare stories.";
    if (totalAsked === 0) return "👇 Read the case, then tap a suspect to question them.";
    return null;
  })();

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-20 bg-ink/95 px-3 pb-2 pt-2 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="font-type text-sm uppercase tracking-widest text-amber">
            L{cfg.level} · {cfg.name}
          </div>
          <div className="flex items-center gap-3">
            <span aria-label={`${props.badges} badges left`} className="text-lg tracking-tight">
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < props.badges ? "" : "opacity-20 grayscale"}>🛡️</span>
              ))}
            </span>
            <span key={props.score} className="pop font-type text-paper">⭐ {props.score}</span>
            <MuteButton className="text-base" />
            <button onClick={() => confirm("Quit this game? Your progress will be lost.") && props.onQuit()} className="text-mute" aria-label="Quit game">
              ✕
            </button>
          </div>
        </div>

        {/* Always-visible case summary: tap to re-read the case and evidence */}
        <button
          onClick={() => setShowCase(true)}
          className="mt-1.5 flex w-full items-center gap-2.5 rounded-xl bg-paper px-3 py-1.5 text-left text-[#2b2620] active:bg-paper-2"
          aria-label="Show case summary and evidence"
        >
          <span className="text-xl">🗂️</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-type text-[15px] leading-tight">{view.title}</span>
            <span className="block truncate text-xs text-[#5a5046]">🎯 {view.item} · 🕒 {view.timeOfCrime}</span>
          </span>
          <span className="shrink-0 text-right text-xs leading-tight">
            <span key={active.questionsLeft} className={`pop block font-type text-sm ${active.questionsLeft <= 2 ? "text-stamp" : ""}`}>❓ {active.questionsLeft} left</span>
            <span className="block text-[10px] text-[#5a5046]">shared</span>
            {active.timeLeft != null && (
              <span className={`block font-type text-sm ${active.timeLeft <= 30 ? "heartbeat text-stamp" : ""}`}>⏱ {fmt(active.timeLeft)}</span>
            )}
          </span>
        </button>

        {/* Tabs: case, notebook, then one per suspect */}
        <nav className="mt-1.5 flex gap-1.5" aria-label="Case, notes and suspects">
          <Tab selected={tab === "file"} onClick={() => { sfx.tap(); setTab("file"); }}>
            <span className="text-lg leading-none">📁</span>
            <span>Case</span>
          </Tab>
          <Tab selected={tab === "notes"} onClick={() => { sfx.paper(); setTab("notes"); }}>
            <span className="text-lg leading-none">📒</span>
            <span>Notes</span>
          </Tab>
          <span className="my-2 w-px shrink-0 bg-ink-3" aria-hidden />
          {view.suspects.map((s) => (
            <Tab key={s.id} selected={tab === s.id} onClick={() => { sfx.tap(); setTab(s.id); }}>
              <span className={`text-lg leading-none ${tab === s.id ? "pop" : ""}`}>{s.avatar}</span>
              <span className="w-full truncate text-center">{first(s.name)}</span>
              {(active.transcripts[s.id]?.length ?? 0) > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber text-[10px] text-ink">
                  {active.transcripts[s.id].length}
                </span>
              )}
            </Tab>
          ))}
        </nav>

        {guide && (
          <div className="rise mt-1.5 flex items-start gap-2 rounded-lg bg-amber/15 px-2.5 py-1.5 text-[13px] leading-snug text-paper ring-1 ring-amber/30">
            <span className="flex-1">{guide}</span>
            <button onClick={() => setGuideOff(true)} className="text-mute" aria-label="Hide tips">✕</button>
          </div>
        )}
      </header>

      {/* Body */}
      <div ref={scroller} className="flex-1 overflow-y-auto px-4 pb-4 pt-2">
        {tab === "notes" ? (
          <NotebookView view={view} transcripts={active.transcripts} hints={active.hints} onPick={setTab} />
        ) : !suspect ? (
          <CaseFileView active={active} onPick={setTab} debug={props.debug} />
        ) : (
          <div className="flex flex-col gap-3">
            <div key={suspect.id} className="paper flip-in flex items-start gap-3 rounded-xl p-3">
              <div className="flex flex-col items-center">
                <div className={`text-4xl ${pending ? "wobble" : "bob"}`}>{suspect.avatar}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-type text-lg leading-tight">{suspect.name}</div>
                <div className="text-sm text-[#5a5046]">{suspect.role}</div>
                <p className="mt-2 text-[15px] italic">&ldquo;{suspect.opening}&rdquo;</p>
                {(() => {
                  const p = pressureFor(messages.length);
                  return (
                    <div className="mt-2 flex items-center gap-2 text-xs text-[#5a5046]">
                      <span>Pressure</span>
                      <div className="flex min-w-0 flex-1 gap-1">
                        {PRESSURE.map((lvl, i) => (
                          <span key={lvl.label} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= PRESSURE.indexOf(p) ? p.color : "bg-[#5a5046]/20"}`} />
                        ))}
                      </div>
                      <span key={p.label} className="pop shrink-0 whitespace-nowrap">{p.face} {p.label}</span>
                    </div>
                  );
                })()}
              </div>
            </div>

            {messages.map((m, i) => {
              const key = `${suspect.id}:${i}`;
              const isLast = i === messages.length - 1;
              const scanning = busy === "scan" && isLast;
              return (
              <div key={i} className="flex flex-col gap-1">
                <div className="slide-in max-w-[85%] self-end rounded-2xl rounded-br-sm bg-amber px-3 py-2 text-[15px] text-ink">{m.q}</div>
                <div className="rise flex max-w-[90%] items-end gap-2 self-start">
                  <span className="text-xl">{suspect.avatar}</span>
                  <div
                    className={`relative overflow-hidden rounded-2xl rounded-bl-sm bg-paper px-3 py-2 pr-8 text-[15px] text-[#2b2620] transition ${
                      m.pinned ? "ring-2 ring-amber" : ""
                    } ${m.scan === "lie" ? "shake ring-2 ring-stamp" : ""}`}
                  >
                    {scanning && <div className="scanline" />}
                    <button
                      onClick={() => props.onPin(suspect.id, i)}
                      className={`press absolute right-1.5 top-1.5 text-sm transition ${m.pinned ? "" : "opacity-30 grayscale"}`}
                      aria-label={m.pinned ? "Unpin this answer" : "Pin as suspicious"}
                      title="Pin as suspicious"
                    >
                      📌
                    </button>
                    {typing === key ? <Typewriter text={m.a} onDone={() => setTyping(null)} /> : m.a}
                    {m.scan && (
                      <div className="mt-2">
                        <span className={`thump stamp text-xs ${m.scan === "truth" ? "text-leaf" : "text-stamp"}`}>
                          {m.scan === "truth" ? "TRUTH" : "LIE DETECTED"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                {props.debug && (
                  <div className="ml-8 text-[11px] text-mute">
                    {m.source === "ai" ? "AI reply" : "Offline reply"} · retrieved: {m.retrieved.join(", ")}
                  </div>
                )}
              </div>
              );
            })}
            {pending && (
              <div className="rise flex items-end gap-2 self-start">
                <span className="wobble text-xl">{suspect.avatar}</span>
                <span className="rounded-2xl rounded-bl-sm bg-paper px-4 py-2">
                  <TypingDots />
                </span>
              </div>
            )}
            {messages.length === 1 && !pending && (
              <p className="rise self-center text-xs text-mute">Tip: tap 📌 on an answer that feels off. Pins collect in Notes.</p>
            )}
          </div>
        )}
        {error && <p className="mt-3 rounded-lg bg-stamp/20 p-3 text-sm text-paper">{error}</p>}
      </div>

      {/* Question composer for the selected suspect */}
      {suspect && (
        <div className="border-t border-ink-3 bg-ink-2 px-3 pb-2 pt-2">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <button
              onClick={() => { sfx.whoosh(); setPicking(true); }}
              className="press flex min-w-0 flex-1 items-center gap-2 rounded-full bg-ink-3 py-1.5 pl-2 pr-3 text-left text-paper"
              aria-label="Switch suspect"
            >
              <span className="text-lg leading-none">{suspect.avatar}</span>
              <span className="truncate">Asking <b>{first(suspect.name)}</b></span>
              <span className="ml-auto shrink-0 text-amber">🔁 Switch</span>
            </button>
            <button onClick={() => setShowCase(true)} className="shrink-0 rounded-full border border-amber/50 px-3 py-1.5 text-amber">
              📎 Evidence
            </button>
          </div>
          <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-2 [mask-image:linear-gradient(to_right,black_85%,transparent)]">
            {(Object.keys(TOPIC_LABELS) as Topic[]).filter((t) => !askedTopics.has(t)).map((t) => {
              const q = t === "item" ? `When did you last see ${view.item}?` : t === "alibi" ? `Where were you at ${view.timeOfCrime}?` : TOPIC_LABELS[t];
              return <Chip key={t} disabled={locked} onClick={() => ask(q, t)}>{q}</Chip>;
            })}
            {view.clues.filter((c) => !askedTopics.has(`clue:${c.id}`)).map((c) => (
              <Chip key={c.id} variant="clue" disabled={locked} onClick={() => ask(`What can you tell me about the ${c.title}?`, undefined, c.id)}>
                Ask about 📎 {c.title}
              </Chip>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) ask(draft.trim());
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={300}
              placeholder={outOfQuestions ? "No questions left" : `Or type your own question…`}
              disabled={locked}
              className="min-w-0 flex-1 rounded-xl bg-ink px-3 py-3 text-[16px] text-paper placeholder:text-mute focus:outline-none focus:ring-2 focus:ring-amber disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!draft.trim() || locked}
              className="rounded-xl bg-amber px-4 font-type text-ink disabled:opacity-40"
            >
              Ask
            </button>
          </form>
        </div>
      )}

      {/* Action bar */}
      <div className="z-20 flex gap-2 bg-ink px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <button
          onClick={() => run("hint", props.onHint)}
          disabled={!!busy}
          className="press flex-1 rounded-xl bg-ink-3 py-2 text-sm leading-tight text-paper disabled:opacity-40"
        >
          {busy === "hint" ? <span className="blink">💡 Thinking…</span> : (
            <>
              💡 Hint
              <span className="block text-[10px] text-mute">costs {HINT_COST} pts</span>
            </>
          )}
        </button>
        <button
          onClick={() => suspect && run("scan", () => props.onDetector(suspect.id))}
          disabled={!suspect || !canScan}
          title={!suspect ? "Open a suspect first" : !last ? "Ask a question first" : ""}
          className={`press flex-1 rounded-xl py-2 text-sm leading-tight text-paper disabled:opacity-40 ${canScan ? "bg-leaf/30 ring-1 ring-leaf" : "bg-ink-3"}`}
        >
          {busy === "scan" ? (
            <span className="blink">🧪 Scanning…</span>
          ) : (
            <>
              🧪 Lie detector
              <span className="block text-[10px] text-mute">
                {props.detectorLeft === 0 ? "used up" : !suspect ? "open a suspect" : !last ? "ask first" : last.scan ? "already scanned" : "1 use · last answer"}
              </span>
            </>
          )}
        </button>
        <button
          onClick={() => { sfx.whoosh(); setAccusing(true); }}
          className={`press flex-[1.3] rounded-xl bg-stamp py-3 font-type text-lg text-paper shadow-lg shadow-stamp/30 ${totalAsked >= 3 ? "shine" : ""}`}
        >
          ⚖️ Accuse
        </button>
      </div>

      {active.timeLeft != null && active.timeLeft > 0 && active.timeLeft <= 15 && <div className="danger-vignette" aria-hidden />}
      {showCase && <CaseSheet view={view} hints={active.hints} onClose={() => setShowCase(false)} />}
      {picking && (
        <SuspectPicker
          suspects={view.suspects}
          current={suspect?.id}
          counts={Object.fromEntries(view.suspects.map((s) => [s.id, active.transcripts[s.id]?.length ?? 0]))}
          questionsLeft={active.questionsLeft}
          onPick={(id) => {
            setTab(id);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}

      {(accusing || forced) && (
        <AccuseSheet
          suspects={view.suspects}
          clues={view.clues}
          forced={forced}
          badges={props.badges}
          reason={outOfTime ? "Time's up!" : outOfQuestions ? "Out of questions!" : ""}
          onCancel={() => setAccusing(false)}
          onAccuse={props.onAccuse}
        />
      )}
    </div>
  );
}

function Tab({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={`press relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition ${
        selected ? "bg-paper text-[#2b2620]" : "bg-ink-2 text-paper/80"
      }`}
    >
      {children}
    </button>
  );
}

function Chip({ children, onClick, disabled, variant }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; variant?: "clue" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`press shrink-0 rounded-full px-3 py-2 text-sm disabled:opacity-40 ${
        variant === "clue" ? "border border-amber/50 text-amber" : "bg-ink-3 text-paper"
      }`}
    >
      {children}
    </button>
  );
}

function CaseFileView({ active, onPick, debug }: { active: ActiveCase; onPick: (id: string) => void; debug: boolean }) {
  const v = active.view;
  return (
    <div className="flex flex-col gap-4">
      <section className="paper rise rounded-xl p-4 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div className="font-type text-xs uppercase tracking-widest text-stamp">Case file</div>
          <div className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${v.source === "ai" ? "bg-leaf/20 text-leaf" : "bg-[#5a5046]/15 text-[#5a5046]"}`}>
            {v.source === "ai" ? "AI-written case" : "Archive case"}
          </div>
        </div>
        <h1 className="mt-1 font-type text-2xl leading-tight">{v.title}</h1>
        <div className="text-sm text-[#5a5046]">{v.setting}</div>
        <p className="mt-3 text-[15px]">{v.crime}</p>
        <p className="mt-2 text-sm"><b>Time of the crime:</b> around {v.timeOfCrime}</p>
        {debug && <p className="mt-2 text-[11px] text-[#5a5046]">debug: carefulness {active.carefulness}</p>}
      </section>

      {active.hints.length > 0 && (
        <section className="rounded-xl border border-amber/40 p-3">
          <div className="font-type text-xs uppercase tracking-widest text-amber">Your hints</div>
          <ul className="mt-1 space-y-1 text-sm">{active.hints.map((h, i) => <li key={i}>💡 {h}</li>)}</ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-type text-sm uppercase tracking-widest text-amber">Evidence</h2>
        <div className="grid gap-2">
          {v.clues.map((c) => (
            <div key={c.id} className="rise rounded-xl bg-ink-2 p-3 ring-1 ring-ink-3">
              <div className="font-type text-paper">📎 {c.title}</div>
              <div className="mt-1 text-sm text-paper/75">{c.detail}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-type text-sm uppercase tracking-widest text-amber">Suspects · tap one to question them</h2>
        <div className="grid grid-cols-1 gap-2">
          {v.suspects.map((s: PublicSuspect) => (
            <button key={s.id} onClick={() => onPick(s.id)} className="rise flex w-full min-w-0 items-center gap-3 rounded-xl bg-ink-2 p-3 text-left ring-1 ring-ink-3 active:bg-ink-3">
              <span className="text-3xl">{s.avatar}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-type text-paper">{s.name}</span>
                <span className="block text-xs text-mute">{s.role}</span>
                <span className="mt-1 block truncate text-sm italic text-paper/70">&ldquo;{s.opening}&rdquo;</span>
              </span>
              <span className="text-mute">›</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function AccuseSheet(props: {
  suspects: PublicSuspect[];
  clues: { id: string; title: string; detail: string }[];
  forced: boolean;
  reason: string;
  badges: number;
  onCancel: () => void;
  onAccuse: (suspectId: string, clueId: string) => Promise<void>;
}) {
  const [who, setWho] = useState<string | null>(null);
  const [clue, setClue] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!who || !clue) return;
    setSending(true);
    setError(null);
    try {
      await props.onAccuse(who, clue);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not file the accusation.");
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" role="dialog" aria-modal="true" aria-label="Make an accusation">
      <div className="paper rise max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="font-type text-2xl text-stamp">{props.reason || "Make your accusation"}</h2>
          {!props.forced && (
            <button onClick={props.onCancel} className="text-2xl text-[#5a5046]" aria-label="Cancel">✕</button>
          )}
        </div>
        <p className="mt-1 text-sm text-[#5a5046]">
          {props.forced ? "You must accuse now. " : ""}Name the culprit <b>and</b> the clue that proves it. A wrong call costs 1 🛡️ (you have {props.badges}).
        </p>

        <h3 className="mt-4 font-type text-sm uppercase tracking-widest">1. Who did it?</h3>
        <div className={`mt-2 grid gap-2 ${props.suspects.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
          {props.suspects.map((s) => (
            <button
              key={s.id}
              onClick={() => { sfx.tap(); setWho(s.id); }}
              aria-pressed={who === s.id}
              className={`relative flex flex-col items-center rounded-xl p-2 text-xs ring-2 transition ${who === s.id ? "bg-stamp text-paper ring-stamp" : "bg-paper-2 ring-transparent"}`}
            >
              <span className={`text-3xl ${who === s.id ? "pop" : ""}`}>{s.avatar}</span>
              <span className="mt-1 font-type">{s.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>

        <h3 className="mt-5 font-type text-sm uppercase tracking-widest">2. Which clue proves it?</h3>
        <div className="mt-2 grid gap-2">
          {props.clues.map((c) => (
            <button
              key={c.id}
              onClick={() => { sfx.paper(); setClue(c.id); }}
              aria-pressed={clue === c.id}
              className={`rounded-xl p-3 text-left text-sm ring-2 transition ${clue === c.id ? "bg-ink text-paper ring-ink" : "bg-paper-2 ring-transparent"}`}
            >
              <span className="font-type">{clue === c.id ? "✅" : "📎"} {c.title}</span>
              <span className={`mt-0.5 block text-xs ${clue === c.id ? "text-paper/70" : "text-[#5a5046]"}`}>{c.detail}</span>
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-stamp">{error}</p>}
        <button
          onClick={submit}
          disabled={!who || !clue || sending}
          className={`press mt-5 w-full rounded-xl bg-stamp py-4 font-type text-xl text-paper disabled:opacity-40 ${who && clue ? "shine" : ""}`}
        >
          {sending
            ? "Filing…"
            : !who
              ? "Pick a suspect"
              : !clue
                ? "Pick a clue"
                : `Accuse ${props.suspects.find((s) => s.id === who)?.name.split(" ")[0]}`}
        </button>
      </div>
    </div>
  );
}

/**
 * The notebook: every answer collected so far, grouped by question and lined up suspect by suspect,
 * so the player can spot two stories that can't both be true without scrolling through chats.
 */
function NotebookView(props: { view: CaseView; transcripts: Record<string, Msg[]>; hints: string[]; onPick: (id: string) => void }) {
  const { view, transcripts } = props;
  const all = view.suspects.flatMap((s) => (transcripts[s.id] ?? []).map((m) => ({ s, m })));

  const rows: { key: string; title: string; match: (m: Msg) => boolean; showMissing: boolean }[] = [
    { key: "alibi", title: `🕒 Where were they at ${view.timeOfCrime}?`, match: (m) => m.topic === "alibi", showMissing: true },
    { key: "witness", title: "👀 Who did they see?", match: (m) => m.topic === "witness", showMissing: true },
    { key: "item", title: `🎯 When did they last see ${view.item}?`, match: (m) => m.topic === "item", showMissing: false },
    { key: "motive", title: "💭 How do they feel about it?", match: (m) => m.topic === "motive", showMissing: false },
    { key: "clue", title: "📎 What they said about the evidence", match: (m) => m.topic.startsWith("clue:"), showMissing: false },
    { key: "other", title: "💬 Other answers", match: (m) => m.topic === "other", showMissing: false },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-paper/70">
        <span className="font-type text-amber">📒 Notebook.</span> Every answer, lined up by question. Two answers that can&rsquo;t both be true? Someone is lying.
      </p>

      {props.hints.length > 0 && (
        <section className="rounded-xl border border-amber/40 p-3">
          <div className="font-type text-xs uppercase tracking-widest text-amber">Your hints</div>
          <ul className="mt-1 space-y-1 text-sm">{props.hints.map((h, i) => <li key={i}>💡 {h}</li>)}</ul>
        </section>
      )}

      {all.some(({ m }) => m.pinned) && (
        <section className="rise rounded-xl bg-amber/10 p-3 ring-1 ring-amber/40">
          <h2 className="mb-2 font-type text-sm text-amber">📌 Pinned as suspicious</h2>
          <div className="grid gap-1.5">
            {all.filter(({ m }) => m.pinned).map(({ s, m }, i) => (
              <NoteLine key={i} suspect={s} text={m.a} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-type text-sm text-amber">🗣️ What they said first</h2>
        <div className="grid gap-1.5">
          {view.suspects.map((s) => (
            <NoteLine key={s.id} suspect={s} text={s.opening} />
          ))}
        </div>
      </section>

      {all.length === 0 && (
        <p className="rounded-xl bg-ink-2 p-4 text-center text-sm text-mute ring-1 ring-ink-3">
          No answers yet. Tap a suspect above and ask where they were at {view.timeOfCrime}.
        </p>
      )}

      {rows.map((row) => {
        const entries = all.filter(({ m }) => row.match(m));
        if (!entries.length && !(row.showMissing && all.length)) return null;
        return (
          <section key={row.key}>
            <h2 className="mb-2 font-type text-sm text-amber">{row.title}</h2>
            <div className="grid gap-1.5">
              {row.showMissing
                ? view.suspects.map((s) => {
                    const mine = entries.filter((e) => e.s.id === s.id);
                    return mine.length ? (
                      mine.map((e, i) => <NoteLine key={`${s.id}${i}`} suspect={s} text={e.m.a} scan={e.m.scan} />)
                    ) : (
                      <button
                        key={s.id}
                        onClick={() => props.onPick(s.id)}
                        className="flex items-center gap-2 rounded-lg border border-dashed border-ink-3 px-3 py-2 text-left text-sm text-mute"
                      >
                        <span>{s.avatar}</span>
                        <span className="flex-1">{first(s.name)}: not asked yet</span>
                        <span className="text-amber">Ask →</span>
                      </button>
                    );
                  })
                : entries.map((e, i) => (
                    <NoteLine
                      key={i}
                      suspect={e.s}
                      text={e.m.a}
                      scan={e.m.scan}
                      about={row.key === "clue" || row.key === "other" ? e.m.q : undefined}
                    />
                  ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function NoteLine({ suspect, text, scan, about }: { suspect: PublicSuspect; text: string; scan?: "truth" | "lie"; about?: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-ink-2 px-3 py-2 text-sm ring-1 ring-ink-3">
      <span className="text-lg leading-none">{suspect.avatar}</span>
      <div className="min-w-0 flex-1">
        <span className="font-type text-paper">{first(suspect.name)}: </span>
        {about && <span className="block text-xs text-mute">You asked: {about}</span>}
        <span className="text-paper/85">{text}</span>
        {scan && (
          <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${scan === "truth" ? "bg-leaf/25 text-leaf" : "bg-stamp/25 text-stamp"}`}>
            {scan === "truth" ? "truth" : "lie"}
          </span>
        )}
      </div>
    </div>
  );
}

/** Bottom sheet with the case summary and evidence, reachable from any tab. */
function CaseSheet({ view, hints, onClose }: { view: CaseView; hints: string[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" role="dialog" aria-modal="true" aria-label="Case summary" onClick={onClose}>
      <div
        className="paper rise max-h-[85dvh] w-full max-w-[460px] overflow-y-auto rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-type text-xs uppercase tracking-widest text-stamp">The case</div>
            <h2 className="font-type text-2xl leading-tight">{view.title}</h2>
          </div>
          <button onClick={onClose} className="text-2xl text-[#5a5046]" aria-label="Close">✕</button>
        </div>
        <p className="mt-2 text-[15px]">{view.crime}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-paper-2 px-3 py-2">🎯 {view.item}</div>
          <div className="rounded-lg bg-paper-2 px-3 py-2">🕒 Around {view.timeOfCrime}</div>
        </div>

        <h3 className="mt-5 font-type text-sm uppercase tracking-widest">📎 Your evidence</h3>
        <div className="mt-2 grid gap-2">
          {view.clues.map((c) => (
            <div key={c.id} className="rounded-lg bg-paper-2 p-3">
              <div className="font-type">{c.title}</div>
              <div className="mt-0.5 text-sm text-[#5a5046]">{c.detail}</div>
            </div>
          ))}
        </div>

        {hints.length > 0 && (
          <>
            <h3 className="mt-5 font-type text-sm uppercase tracking-widest">💡 Your hints</h3>
            <ul className="mt-1 space-y-1 text-sm">{hints.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </>
        )}

        <p className="mt-5 rounded-lg bg-ink/5 p-3 text-sm">
          <b>Goal:</b> find whose story clashes with a clue or another suspect, then tap <b>⚖️ Accuse</b> and pick that clue.
        </p>
        <button onClick={onClose} className="mt-4 w-full rounded-xl bg-ink py-3 font-type text-paper">Back to the case</button>
      </div>
    </div>
  );
}

/** Bottom sheet for jumping between suspects from inside a chat. */
function SuspectPicker(props: {
  suspects: PublicSuspect[];
  current?: string;
  counts: Record<string, number>;
  questionsLeft: number;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60" role="dialog" aria-modal="true" aria-label="Choose a suspect" onClick={props.onClose}>
      <div
        className="paper rise max-h-[85dvh] w-full max-w-[460px] overflow-y-auto rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-type text-2xl">Who do you want to question?</h2>
            <p className="mt-1 text-sm text-[#5a5046]">
              {props.questionsLeft} question{props.questionsLeft === 1 ? "" : "s"} left, shared by everyone. Go back to anyone at any time.
            </p>
          </div>
          <button onClick={props.onClose} className="text-2xl text-[#5a5046]" aria-label="Close">✕</button>
        </div>
        <div className="mt-4 grid gap-2">
          {props.suspects.map((s) => (
            <button
              key={s.id}
              onClick={() => props.onPick(s.id)}
              className={`flex w-full min-w-0 items-center gap-3 rounded-xl p-3 text-left ${s.id === props.current ? "bg-ink text-paper" : "bg-paper-2"}`}
            >
              <span className="text-3xl">{s.avatar}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-type">{s.name}</span>
                <span className={`block text-xs ${s.id === props.current ? "text-paper/70" : "text-[#5a5046]"}`}>
                  {s.role} · {props.counts[s.id] ? `asked ${props.counts[s.id]}` : "not asked yet"}
                </span>
              </span>
              <span className="shrink-0 text-sm">{s.id === props.current ? "Talking now" : "Question →"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
