"use client";

import { useEffect, useState } from "react";
import { sfx } from "@/lib/sfx";
import { ACHIEVEMENTS, getAchievements, getXP, rankFor } from "@/lib/progress";
import { Dust, MuteButton } from "./fx";
import { getPlayer, savePlayer, track } from "@/lib/player";

/** A scripted 20-second sample interrogation that loops on the welcome screen. */
const SAMPLE = [
  { who: "you", text: "Where were you at 8:45?" },
  { who: "them", text: "In the library, revising. Till about 9:15." },
  { who: "you", text: "Did you see anyone else?" },
  { who: "them", text: "No one. The library was empty." },
  { who: "note", text: "📎 Clue: library sign-out sheet says he left at 8:35." },
  { who: "you", text: "Then why did you sign out at 8:35?" },
  { who: "them", text: "I... must have written the wrong time." },
  { who: "note", text: "🔍 Caught him. That's the contradiction." },
];

function SampleInterrogation() {
  const [shown, setShown] = useState(3);
  useEffect(() => {
    const t = setInterval(() => setShown((n) => (n >= SAMPLE.length + 2 ? 3 : n + 1)), 2300);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex h-[240px] flex-col justify-end gap-2 overflow-hidden rounded-xl bg-ink-2 p-3 ring-1 ring-ink-3" aria-label="Sample interrogation">
      {SAMPLE.slice(0, Math.min(shown, SAMPLE.length)).map((m, i) => (
        <div
          key={i}
          className={`rise max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
            m.who === "you"
              ? "self-end bg-amber text-ink"
              : m.who === "them"
                ? "self-start bg-paper text-[#2b2620]"
                : "self-center bg-transparent text-center text-xs text-amber"
          }`}
        >
          {m.who === "them" && <span className="mr-1 bob">🧑‍🎓</span>}
          {m.text}
        </div>
      ))}
    </div>
  );
}

const RULES: [string, string][] = [
  ["🗂️", "Each level is a new case. One suspect did it, and they're lying to you."],
  ["💬", "Question any suspect, in any order. Switch between them anytime: your questions are shared."],
  ["🔎", "Find the contradiction between a story and a clue, or between two stories."],
  ["📌", "Pin answers that feel off. Watch each suspect's pressure rise as you push them."],
  ["⚖️", "Accuse: pick the culprit AND the clue that proves it."],
  ["🛡️", "3 badges per game. A wrong accusation costs one. Lose all 3 and the game ends."],
  ["⭐", "100 per case + 10 per unused question. Hints cost 15. One Lie Detector per game."],
];

export default function Welcome({ best, onStart, onFeedback }: { best: number; onStart: () => void; onFeedback: () => void }) {
  const [xp, setXp] = useState(0);
  const [name, setName] = useState("");
  const [known, setKnown] = useState(false);
  const [ach, setAch] = useState(0);
  const [rules, setRules] = useState(false);
  useEffect(() => {
    // Browser-only progress, read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setXp(getXP());
    setAch(getAchievements().length);
    setRules(getXP() === 0);
    const p = getPlayer();
    if (p) {
      setName(p.name);
      setKnown(true);
    }
  }, []);
  const nameOk = name.trim().length >= 2;
  const rank = rankFor(xp);
  const total = Object.keys(ACHIEVEMENTS).length;

  return (
    <div className="relative flex flex-1 flex-col gap-5 overflow-hidden px-5 pb-8 pt-8">
      <div className="spotlight" aria-hidden />
      <Dust />
      <div className="absolute right-4 top-4 z-10"><MuteButton /></div>

      <header className="relative text-center">
        <div className="thump stamp text-6xl text-stamp">ALIBI</div>
        <p className="rise mt-4 font-type text-lg text-amber" style={{ animationDelay: "0.4s" }}>Catch the liar.</p>
        <p className="rise mx-auto mt-2 max-w-xs text-sm text-paper/70" style={{ animationDelay: "0.6s" }}>
          Three cases. AI suspects with stories to tell. One of them is lying to your face.
        </p>
      </header>

      {/* Detective profile: rank, XP bar, trophies */}
      <section className="rise relative flex items-center gap-3 rounded-2xl bg-ink-2/90 p-3 ring-1 ring-amber/25" style={{ animationDelay: "0.7s" }}>
        <div className="bob grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber to-[#8a5a14] text-2xl shadow-lg">{rank.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between">
            <span className="font-type text-paper">{rank.name}</span>
            <span className="text-[11px] text-mute">{rank.next ? `${xp} / ${rank.next.xp} XP` : `${xp} XP · max rank`}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-3">
            <div className="fill-bar h-full rounded-full bg-gradient-to-r from-amber to-[#f5c96a]" style={{ "--to": `${rank.pct}%` } as React.CSSProperties} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-mute">
            <span>🏆 {ach}/{total} achievements</span>
            {best > 0 && <span>Best ⭐ {best}</span>}
          </div>
        </div>
      </section>

      <div className="rise relative" style={{ animationDelay: "0.8s" }}>
        <SampleInterrogation />
      </div>

      <form
        className="rise relative flex flex-col gap-3"
        style={{ animationDelay: "0.9s" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!nameOk) return;
          sfx.stamp();
          savePlayer(name);
          track("login");
          onStart();
        }}
      >
        {known ? (
          <div className="flex items-center justify-between rounded-xl bg-ink-2 px-4 py-3 ring-1 ring-ink-3">
            <span className="text-sm text-paper/80">🪪 Detective <b className="font-type text-paper">{name}</b></span>
            <button type="button" onClick={() => setKnown(false)} className="text-xs text-mute underline">Change</button>
          </div>
        ) : (
          <label className="block">
            <span className="mb-1 block font-type text-xs uppercase tracking-widest text-amber">Your detective name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoComplete="nickname"
              placeholder="e.g. Sherlock"
              className="w-full rounded-xl bg-ink-2 px-4 py-3 text-lg text-paper outline-none ring-1 ring-ink-3 placeholder:text-mute/60 focus:ring-2 focus:ring-amber"
            />
          </label>
        )}
        <button type="submit" disabled={!nameOk} className="shine glow press rounded-2xl bg-amber py-4 font-type text-2xl text-ink disabled:opacity-50 disabled:[animation:none]">
          🔎 Start investigation
        </button>
      </form>

      <section className="paper relative rounded-xl shadow-xl">
        <button
          onClick={() => {
            sfx.paper();
            setRules(!rules);
          }}
          className="flex w-full items-center justify-between p-4 text-left"
          aria-expanded={rules}
        >
          <span className="font-type text-lg uppercase tracking-widest text-stamp">How to play</span>
          <span className={`text-xl transition-transform ${rules ? "rotate-180" : ""}`}>▾</span>
        </button>
        {rules && (
          <div className="rise px-5 pb-5">
            <ul className="space-y-3 text-[15px] leading-snug">
              {RULES.map(([icon, text], i) => (
                <li key={text} className="slide-in flex gap-3" style={{ animationDelay: `${i * 0.06}s` }}>
                  <span className="text-lg leading-none">{icon}</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              {[
                ["🔰", "Rookie", "3 suspects", "10 questions"],
                ["🕵️", "Inspector", "4 suspects", "8 questions + a red herring"],
                ["⭐", "Chief", "5 suspects", "6 questions, 2 liars, 3:00"],
              ].map(([icon, name, a, b], i) => (
                <div key={name} className="deal rounded-lg bg-paper-2 p-2" style={{ animationDelay: `${0.3 + i * 0.1}s` }}>
                  <div className="text-xl">{icon}</div>
                  <div className="font-type text-sm">L{i + 1} {name}</div>
                  <div className="mt-1 text-[#5a5046]">{a}</div>
                  <div className="text-[#5a5046]">{b}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
      <p className="relative text-center text-xs text-mute">
        Suspects are played by AI. Every game writes fresh cases.{" "}
        <button onClick={onFeedback} className="underline">Give feedback</button>
      </p>
    </div>
  );
}
