import type { CaseFile, QA, Suspect, Topic } from "./types";

/**
 * Case-file retrieval (the RAG step).
 *
 * The case file is split into small chunks. Before each answer we:
 *  1. Keep only chunks this suspect is allowed to know (access control):
 *     their own facts, timeline events they witnessed, public clues, their own past answers.
 *     The culprit's identity and other suspects' facts are never candidates, so they can't leak.
 *  2. Score the remaining chunks against the question (keyword overlap weighted by rarity,
 *     plus bonuses for matching times, names and topics) and keep the top few.
 *  3. Always pin the suspect's persona, their alibi, and their last two answers, so the story stays consistent.
 */

export type Chunk = {
  id: string;
  label: string;
  text: string;
  kind: "persona" | "fact" | "timeline" | "clue" | "history";
  topic?: Topic;
};

const STOP = new Set(
  "a an the and or but if of to in on at for with from by about is are was were be been am i you he she they we it this that these those what when where who why how did do does done your my me his her their our its there here then than so not no yes just any some have has had can could would should will tell said say saw see".split(" "),
);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9:\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** Pull clock times like "9", "9pm", "9:30", "21:15" out of text, as minutes past midnight (mod 12h). */
function times(text: string): number[] {
  const out: number[] = [];
  const re = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const h = parseInt(m[1], 10);
    if (h > 23) continue;
    if (!m[2] && !m[3] && h > 12) continue;
    out.push(((h % 12) * 60 + (m[2] ? parseInt(m[2], 10) : 0)) % 720);
  }
  return out;
}

const TOPIC_WORDS: Record<Topic, string[]> = {
  alibi: ["where", "were", "doing", "alibi", "located", "place", "whereabouts", "time", "evening", "night"],
  witness: ["see", "saw", "seen", "anyone", "anybody", "notice", "noticed", "else", "who", "someone", "spot"],
  motive: ["why", "motive", "feel", "think", "angry", "reason", "want", "benefit", "hate", "like", "gain"],
  item: ["last", "item", "touch", "touched", "safe", "case", "laptop", "trophy", "deck", "card"],
};

export function detectTopic(question: string): Topic | null {
  const q = question.toLowerCase();
  let best: Topic | null = null;
  let bestScore = 0;
  for (const t of Object.keys(TOPIC_WORDS) as Topic[]) {
    const s = TOPIC_WORDS[t].reduce((n, w) => n + (new RegExp(`\\b${w}\\b`).test(q) ? 1 : 0), 0);
    if (s > bestScore) {
      best = t;
      bestScore = s;
    }
  }
  return best;
}

/** Build the chunks one suspect is allowed to know. */
export function chunksFor(file: CaseFile, suspect: Suspect, history: QA[]): Chunk[] {
  const chunks: Chunk[] = [];
  chunks.push({
    id: "persona",
    label: "Persona",
    kind: "persona",
    text: `You are ${suspect.name}, ${suspect.role}. Personality: ${suspect.personality} Your opening statement: "${suspect.opening}"`,
  });
  for (const fact of suspect.facts) {
    const text =
      fact.truth && fact.truth !== fact.claim
        ? `[${fact.topic}] WHAT YOU SAY: ${fact.claim} | WHAT REALLY HAPPENED (never admit): ${fact.truth}`
        : `[${fact.topic}] ${fact.claim}`;
    chunks.push({ id: `fact:${fact.topic}`, label: `Own fact: ${fact.topic}`, kind: "fact", topic: fact.topic, text });
  }
  file.timeline.forEach((e, i) => {
    if (e.knownBy.includes("all") || e.knownBy.includes(suspect.id)) {
      chunks.push({ id: `time:${i}`, label: `Timeline ${e.time}`, kind: "timeline", text: `${e.time}: ${e.event}` });
    }
  });
  for (const c of file.clues) {
    chunks.push({ id: `clue:${c.id}`, label: `Clue: ${c.title}`, kind: "clue", text: `Evidence the detective holds: "${c.title}" - ${c.detail}` });
  }
  history.forEach((h, i) => {
    chunks.push({ id: `hist:${i}`, label: `Earlier answer #${i + 1}`, kind: "history", text: `Detective asked: "${h.q}" You answered: "${h.a}"` });
  });
  return chunks;
}

export type Retrieval = { pinned: Chunk[]; retrieved: Chunk[] };

export function retrieve(file: CaseFile, suspect: Suspect, history: QA[], question: string, k = 5): Retrieval {
  const all = chunksFor(file, suspect, history);
  const pinnedIds = new Set(["persona", "fact:alibi"]);
  const lastTwo = history.length - 2;
  history.forEach((_, i) => {
    if (i >= lastTwo) pinnedIds.add(`hist:${i}`);
  });

  const pinned = all.filter((c) => pinnedIds.has(c.id));
  const candidates = all.filter((c) => !pinnedIds.has(c.id));

  // Inverse document frequency over the candidate set: rare words count more.
  const docTokens = candidates.map((c) => new Set(tokens(c.text)));
  const df = new Map<string, number>();
  docTokens.forEach((set) => set.forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const n = candidates.length || 1;

  const qTokens = tokens(question);
  const qTimes = times(question);
  const qTopic = detectTopic(question);
  const names = file.suspects.map((s) => ({ first: s.name.split(" ").pop()!.toLowerCase(), firstName: s.name.split(" ")[0].toLowerCase(), full: s.name.toLowerCase() }));

  const scored = candidates.map((c, i) => {
    let score = 0;
    for (const t of qTokens) if (docTokens[i].has(t)) score += Math.log(1 + n / (df.get(t) ?? 1));
    if (qTimes.length) {
      const ct = times(c.text);
      if (ct.some((a) => qTimes.some((b) => Math.abs(a - b) <= 20))) score += 3;
    }
    if (qTopic && c.topic === qTopic) score += 4;
    const lower = c.text.toLowerCase();
    for (const nm of names) {
      const asked = question.toLowerCase();
      if ((asked.includes(nm.firstName) || asked.includes(nm.first)) && (lower.includes(nm.firstName) || lower.includes(nm.full))) score += 2;
    }
    return { c, score };
  });

  const retrieved = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.c);

  return { pinned, retrieved };
}
