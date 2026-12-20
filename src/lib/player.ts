"use client";

/** The player's detective name and a random id, kept in this browser. No password, no email. */
export type Player = { id: string; name: string };

const PLAYER_KEY = "alibi.player";
const FEEDBACK_KEY = "alibi.feedbackGiven";
const CASES_KEY = "alibi.casesPlayed";

export function getPlayer(): Player | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) || "null");
    return p && typeof p.id === "string" && typeof p.name === "string" ? p : null;
  } catch {
    return null;
  }
}

export function savePlayer(name: string): Player {
  const existing = getPlayer();
  const id = existing?.id ?? (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const player = { id, name: name.trim().slice(0, 40) };
  localStorage.setItem(PLAYER_KEY, JSON.stringify(player));
  return player;
}

export const feedbackGiven = () => typeof window !== "undefined" && localStorage.getItem(FEEDBACK_KEY) === "1";
export const markFeedbackGiven = () => localStorage.setItem(FEEDBACK_KEY, "1");
export const casesPlayed = () => Number(localStorage.getItem(CASES_KEY) || 0);
export const countCase = () => localStorage.setItem(CASES_KEY, String(casesPlayed() + 1));

/** Fire-and-forget: a playtest event must never slow down or break the game. */
export function track(type: "login" | "case" | "feedback", data: Record<string, unknown> = {}): Promise<boolean> {
  const p = getPlayer();
  if (!p) return Promise.resolve(false);
  return fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, playerId: p.id, name: p.name, ...data }),
    keepalive: true,
  })
    .then((r) => r.ok)
    .catch(() => false);
}
