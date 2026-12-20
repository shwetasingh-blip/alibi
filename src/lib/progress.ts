/** Long-term progress kept in this browser: detective rank (XP) and achievements. */
const XP_KEY = "alibi.xp";
const ACH_KEY = "alibi.achievements";

export const RANKS = [
  { name: "Rookie", icon: "🔰", xp: 0 },
  { name: "Constable", icon: "👮", xp: 250 },
  { name: "Sleuth", icon: "🔍", xp: 600 },
  { name: "Inspector", icon: "🕵️", xp: 1200 },
  { name: "Chief", icon: "⭐", xp: 2200 },
  { name: "Legend", icon: "👑", xp: 4000 },
];

export function rankFor(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1] ?? null;
  const pct = next ? Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100) : 100;
  return { ...cur, index: i, next, pct };
}

export const getXP = () => (typeof window === "undefined" ? 0 : Number(localStorage.getItem(XP_KEY)) || 0);
export function addXP(n: number) {
  const before = getXP();
  localStorage.setItem(XP_KEY, String(before + n));
  return { before, after: before + n };
}

export const ACHIEVEMENTS = {
  first_question: { icon: "🗣️", name: "Ice Breaker", desc: "Ask your first question" },
  full_lineup: { icon: "👥", name: "Full Lineup", desc: "Question every suspect in a case" },
  lie_spotted: { icon: "🧪", name: "Lie Spotted", desc: "Catch a lie with the Lie Detector" },
  pinboard: { icon: "📌", name: "Pinboard", desc: "Pin 3 suspicious answers in one case" },
  first_solve: { icon: "⚖️", name: "Case Closed", desc: "Solve your first case" },
  no_help: { icon: "🧠", name: "No Help Needed", desc: "Solve a case without hints" },
  sharp_eye: { icon: "🎯", name: "Sharp Eye", desc: "Solve using half your questions or fewer" },
  beat_clock: { icon: "⏱️", name: "Beat the Clock", desc: "Solve Level 3 with 90+ seconds left" },
  flawless: { icon: "💎", name: "Flawless", desc: "Win all 3 cases without losing a badge" },
} as const;
export type AchievementId = keyof typeof ACHIEVEMENTS;

export function getAchievements(): AchievementId[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(ACH_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** Returns true the first time an achievement is earned. */
export function unlock(id: AchievementId): boolean {
  const have = getAchievements();
  if (have.includes(id)) return false;
  localStorage.setItem(ACH_KEY, JSON.stringify([...have, id]));
  return true;
}
