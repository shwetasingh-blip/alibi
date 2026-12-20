"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Base = { type: string; playerId: string; name: string; at: string; device: string; country: string | null };
type CaseEv = Base & { type: "case"; level: number; title: string; solved: boolean; culpritCorrect: boolean; clueCorrect: boolean; questionsUsed: number; questionsMax: number; hintsUsed: number; secondsTaken: number; score: number; aiCase: boolean };
type FeedbackEv = Base & { type: "feedback"; rating: number; fun: number; clarity: "clear" | "somewhat" | "confusing"; playAgain: "yes" | "maybe" | "no"; liked: string; improve: string; casesPlayed: number };
type Ev = (Base & { type: "login" }) | CaseEv | FeedbackEv;

const KEY = "alibi.adminKey";
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const FUN = ["", "😴", "😐", "🙂", "😄", "🤩"];

export default function Dashboard() {
  const [key, setKey] = useState("");
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [storage, setStorage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (k: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin", { method: "POST", headers: { "x-admin-key": k } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load");
      sessionStorage.setItem(KEY, k);
      setEvents(data.events);
      setStorage(data.storage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load");
      setEvents(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const k = sessionStorage.getItem(KEY);
    if (k) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setKey(k);
      load(k);
    }
  }, [load]);

  const stats = useMemo(() => {
    if (!events) return null;
    const cases = events.filter((e): e is CaseEv => e.type === "case");
    const feedback = events.filter((e): e is FeedbackEv => e.type === "feedback");
    const players = new Map<string, { name: string; device: string; country: string | null; first: string; last: string; visits: number; cases: number; solved: number; best: number; rating: number | null }>();
    for (const e of events) {
      const p = players.get(e.playerId) ?? { name: e.name, device: e.device, country: e.country, first: e.at, last: e.at, visits: 0, cases: 0, solved: 0, best: 0, rating: null };
      p.name = e.name || p.name;
      p.last = e.at;
      if (e.type === "login") p.visits++;
      if (e.type === "case") {
        p.cases++;
        if (e.solved) p.solved++;
        p.best = Math.max(p.best, e.score);
      }
      if (e.type === "feedback") p.rating = e.rating;
      players.set(e.playerId, p);
    }
    const byLevel = [1, 2, 3].map((l) => {
      const c = cases.filter((x) => x.level === l);
      return { level: l, played: c.length, solved: c.filter((x) => x.solved).length, q: avg(c.map((x) => x.questionsUsed)), qMax: c[0]?.questionsMax ?? 0, secs: avg(c.map((x) => x.secondsTaken)) };
    });
    const count = <T extends string>(xs: T[], v: T) => xs.filter((x) => x === v).length;
    return {
      players: [...players.values()].sort((a, b) => b.last.localeCompare(a.last)),
      cases,
      feedback: [...feedback].reverse(),
      solveRate: pct(cases.filter((c) => c.solved).length, cases.length),
      wrongClue: cases.filter((c) => c.culpritCorrect && !c.clueCorrect).length,
      aiShare: pct(cases.filter((c) => c.aiCase).length, cases.length),
      rating: avg(feedback.map((f) => f.rating)),
      fun: avg(feedback.map((f) => f.fun)),
      again: pct(count(feedback.map((f) => f.playAgain), "yes"), feedback.length),
      clarity: (["clear", "somewhat", "confusing"] as const).map((c) => [c, count(feedback.map((f) => f.clarity), c)] as const),
      byLevel,
    };
  }, [events]);

  const csv = () => {
    if (!events) return;
    const cols = ["at", "type", "name", "playerId", "device", "country", "level", "title", "solved", "culpritCorrect", "clueCorrect", "questionsUsed", "questionsMax", "hintsUsed", "secondsTaken", "score", "aiCase", "rating", "fun", "clarity", "playAgain", "liked", "improve", "casesPlayed"];
    const cell = (v: unknown) => (v == null ? "" : `"${String(v).replace(/"/g, '""')}"`);
    const rows = events.map((e) => cols.map((c) => cell((e as Record<string, unknown>)[c])).join(","));
    const blob = new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `alibi-playtest-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  if (!stats) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
        <div className="stamp text-center text-4xl text-stamp">ALIBI</div>
        <h1 className="text-center font-type text-xl">Playtest results</h1>
        <form onSubmit={(e) => { e.preventDefault(); load(key.trim()); }} className="flex flex-col gap-3">
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Passcode" className="rounded-xl bg-ink-2 px-4 py-3 text-paper outline-none ring-1 ring-ink-3 focus:ring-2 focus:ring-amber" />
          <button disabled={!key || loading} className="rounded-xl bg-amber py-3 font-type text-lg text-ink disabled:opacity-50">{loading ? "Opening…" : "Open"}</button>
          {error && <p className="text-center text-sm text-stamp">{error}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="admin mx-auto w-full max-w-6xl px-5 py-8 text-paper print:bg-white print:text-black">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="font-type text-xs uppercase tracking-widest text-amber print:text-black">Alibi · AI detective game</div>
          <h1 className="font-type text-3xl">Playtest results</h1>
          <p className="text-sm text-mute">Live data from alibi-ochre.vercel.app · updated {new Date().toLocaleString()}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={() => load(key)} className="rounded-lg bg-ink-2 px-3 py-2 text-sm ring-1 ring-ink-3">{loading ? "…" : "↻ Refresh"}</button>
          <button onClick={csv} className="rounded-lg bg-ink-2 px-3 py-2 text-sm ring-1 ring-ink-3">⬇ CSV</button>
          <button onClick={() => window.print()} className="rounded-lg bg-amber px-3 py-2 text-sm text-ink">🖨 Save as PDF</button>
        </div>
      </header>
      {storage === "none" && (
        <p className="mt-4 rounded-lg bg-stamp/20 p-3 text-sm ring-1 ring-stamp/50">No storage connected, so nothing is being saved yet. Connect a Vercel Blob store to this project and redeploy.</p>
      )}

      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Players" value={stats.players.length} sub={`${stats.players.filter((p) => p.cases > 0).length} finished a case`} />
        <Tile label="Cases played" value={stats.cases.length} sub={`${stats.solveRate}% solved · ${stats.aiShare}% AI-written`} />
        <Tile label="Avg rating" value={stats.feedback.length ? `${stats.rating.toFixed(1)} ★` : "–"} sub={`${stats.feedback.length} feedback report${stats.feedback.length === 1 ? "" : "s"}`} />
        <Tile label="Would play again" value={stats.feedback.length ? `${stats.again}%` : "–"} sub={stats.feedback.length ? `Fun ${stats.fun.toFixed(1)} / 5` : "no reports yet"} />
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <Card title="How each level went">
          <table className="w-full text-sm">
            <thead className="text-left text-mute"><tr><th className="py-1">Level</th><th>Played</th><th>Solved</th><th>Questions used</th><th>Avg time</th></tr></thead>
            <tbody>
              {stats.byLevel.map((l) => (
                <tr key={l.level} className="border-t border-ink-3 print:border-gray-300">
                  <td className="py-1.5">L{l.level}</td><td>{l.played}</td><td>{l.played ? `${pct(l.solved, l.played)}%` : "–"}</td>
                  <td>{l.played ? `${l.q.toFixed(1)} / ${l.qMax}` : "–"}</td><td>{l.played ? `${Math.round(l.secs / 60)}m ${Math.round(l.secs % 60)}s` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {stats.wrongClue > 0 && <p className="mt-2 text-xs text-mute">{stats.wrongClue} accusation{stats.wrongClue === 1 ? "" : "s"} named the right culprit but the wrong clue.</p>}
        </Card>
        <Card title="Was it clear what to do?">
          {stats.clarity.map(([c, n]) => (
            <div key={c} className="mb-2">
              <div className="flex justify-between text-sm capitalize"><span>{c}</span><span className="text-mute">{n}</span></div>
              <div className="h-2.5 rounded-full bg-ink-3 print:bg-gray-200"><div className={`h-full rounded-full ${c === "clear" ? "bg-leaf" : c === "somewhat" ? "bg-amber" : "bg-stamp"}`} style={{ width: `${pct(n, stats.feedback.length)}%` }} /></div>
            </div>
          ))}
        </Card>
      </section>

      <Card title={`Players (${stats.players.length})`} className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-mute"><tr><th className="py-1">Name</th><th>Device</th><th>Country</th><th>First seen</th><th>Visits</th><th>Cases</th><th>Solved</th><th>Best score</th><th>Rating</th></tr></thead>
            <tbody>
              {stats.players.map((p, i) => (
                <tr key={i} className="border-t border-ink-3 print:border-gray-300">
                  <td className="py-1.5 font-medium">{p.name}</td><td>{p.device}</td><td>{p.country ?? "–"}</td><td>{fmt(p.first)}</td>
                  <td>{p.visits}</td><td>{p.cases}</td><td>{p.solved}</td><td>{p.best}</td><td>{p.rating ? "★".repeat(p.rating) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <h2 className="mt-6 font-type text-xl">Feedback ({stats.feedback.length})</h2>
      <section className="mt-2 grid gap-3 md:grid-cols-2">
        {stats.feedback.map((f, i) => (
          <article key={i} className="break-inside-avoid rounded-xl bg-ink-2 p-4 ring-1 ring-ink-3 print:bg-white print:ring-gray-300">
            <div className="flex items-baseline justify-between">
              <b>{f.name}</b>
              <span className="text-xs text-mute">{fmt(f.at)} · {f.device}</span>
            </div>
            <div className="mt-1 text-sm">
              <span className="text-amber print:text-black">{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</span> · Fun {FUN[f.fun]} · {f.clarity} · play again: {f.playAgain} · {f.casesPlayed} case{f.casesPlayed === 1 ? "" : "s"}
            </div>
            {f.liked && <p className="mt-2 text-sm"><span className="text-leaf">👍</span> {f.liked}</p>}
            {f.improve && <p className="mt-1 text-sm"><span className="text-stamp">🔧</span> {f.improve}</p>}
          </article>
        ))}
        {stats.feedback.length === 0 && <p className="text-sm text-mute">No feedback yet. Share the game link and ask players to tap “Rate Alibi”.</p>}
      </section>
    </main>
  );
}

function Tile({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="rounded-xl bg-ink-2 p-4 ring-1 ring-ink-3 print:bg-white print:ring-gray-300">
      <div className="text-xs uppercase tracking-widest text-mute">{label}</div>
      <div className="mt-1 font-type text-3xl text-amber print:text-black">{value}</div>
      <div className="text-xs text-mute">{sub}</div>
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl bg-ink-2 p-4 ring-1 ring-ink-3 print:bg-white print:ring-gray-300 ${className}`}>
      <h2 className="mb-2 font-type text-lg">{title}</h2>
      {children}
    </section>
  );
}
