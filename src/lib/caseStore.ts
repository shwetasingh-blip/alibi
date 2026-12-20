import "server-only";
import { randomUUID } from "node:crypto";
import { generateCase, hasAI } from "./ai";
import { pickFallback } from "./fallbackCases";
import { seal, unseal } from "./seal";
import { levelConfig, StoredCase } from "./types";
import { validateCase } from "./validate";

const GENERATION_BUDGET_MS = 45_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
}

/**
 * Trigger -> output for a new case:
 * Case Generator (LLM) -> validateCase (code) -> one repair attempt -> else offline case.
 */
export async function createCase(level: number, carefulness: number, avoidTitles: string[], avoidKeys: string[]) {
  const cfg = levelConfig(level);
  const care = Math.min(3, Math.max(1, Math.round(carefulness)));
  const started = Date.now();
  let notes: string[] = [];

  if (hasAI()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = GENERATION_BUDGET_MS - (Date.now() - started);
      if (remaining < 10_000) break;
      try {
        const file = await withTimeout(generateCase(cfg, care, avoidTitles, attempt ? notes : undefined), remaining);
        const problems = validateCase(file, cfg);
        if (problems.length === 0) {
          const stored: StoredCase = { id: randomUUID(), level: cfg.level, carefulness: care, source: "ai", file };
          return { stored, fallbackKey: null as string | null, notes: [] as string[] };
        }
        notes = problems;
        console.warn(`[alibi] generated case failed validation (attempt ${attempt + 1}):`, problems);
      } catch (err) {
        notes = [];
        console.error("[alibi] case generation failed:", err instanceof Error ? err.message : err);
        break;
      }
    }
  }

  const fb = pickFallback(cfg.level, avoidKeys);
  const stored: StoredCase = { id: randomUUID(), level: cfg.level, carefulness: care, source: "offline", file: fb.file };
  return { stored, fallbackKey: fb.key, notes };
}

export function sealCase(c: StoredCase): string {
  return seal(c);
}

export function openCase(token: unknown): StoredCase {
  if (typeof token !== "string" || token.length > 200_000) throw new Error("bad case token");
  return unseal<StoredCase>(token);
}
