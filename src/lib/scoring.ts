import type { LevelConfig } from "./types";

export const HINT_COST = 15;

/** 100 per case solved + 10 per unused question + Level 3 time bonus (1 point per 2 seconds left). */
export function casePoints(cfg: LevelConfig, questionsLeft: number, timeLeft: number | null) {
  const base = 100;
  const questions = 10 * questionsLeft;
  const time = cfg.timerSeconds && timeLeft ? Math.floor(timeLeft / 2) : 0;
  return { base, questions, time, total: base + questions + time };
}

/**
 * Adaptive difficulty (game logic, not an LLM): a skill score moves with how the player does.
 * Each level has a base "carefulness" for the culprit (1 sloppy .. 3 careful); skill nudges it by one.
 */
export function nextSkill(skill: number, outcome: { solved: boolean; questionsUsedRatio: number; hintsUsed: number }) {
  let s = skill;
  if (!outcome.solved) s -= 1;
  else if (outcome.questionsUsedRatio <= 0.6 && outcome.hintsUsed === 0) s += 1;
  else if (outcome.hintsUsed >= 2) s -= 0.5;
  return Math.max(-2, Math.min(2, s));
}

export function carefulnessFor(cfg: LevelConfig, skill: number) {
  const adjust = skill >= 1 ? 1 : skill <= -1 ? -1 : 0;
  return Math.max(1, Math.min(3, cfg.baseCarefulness + adjust));
}
