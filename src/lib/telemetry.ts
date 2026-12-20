import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { get, list, put } from "@vercel/blob";
import { z } from "zod";

/**
 * Playtest data: who played, how each case went, and what they thought.
 * Each event is its own small JSON file in Vercel Blob (append-only, so two players
 * never overwrite each other). Without a Blob token (local dev) it goes to .data/events.jsonl.
 */

const short = (n: number) => z.string().trim().max(n);

export const EventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("login"), playerId: short(40), name: short(40).min(1) }),
  z.object({
    type: z.literal("case"),
    playerId: short(40),
    name: short(40),
    level: z.number().int().min(1).max(3),
    title: short(80),
    solved: z.boolean(),
    culpritCorrect: z.boolean(),
    clueCorrect: z.boolean(),
    questionsUsed: z.number().int().min(0).max(20),
    questionsMax: z.number().int().min(0).max(20),
    hintsUsed: z.number().int().min(0).max(20),
    secondsTaken: z.number().int().min(0).max(7200),
    score: z.number().int().min(0).max(5000),
    aiCase: z.boolean(),
  }),
  z.object({
    type: z.literal("feedback"),
    playerId: short(40),
    name: short(40),
    rating: z.number().int().min(1).max(5),
    fun: z.number().int().min(1).max(5),
    clarity: z.enum(["clear", "somewhat", "confusing"]),
    playAgain: z.enum(["yes", "maybe", "no"]),
    liked: short(600).default(""),
    improve: short(600).default(""),
    casesPlayed: z.number().int().min(0).max(100),
  }),
]);

export type GameEvent = z.infer<typeof EventSchema> & { at: string; device: string; country: string | null };

const PREFIX = "alibi-events/";
const LOCAL_FILE = path.join(process.cwd(), ".data", "events.jsonl");
const hasBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export function storageMode(): "blob" | "local" | "none" {
  if (hasBlob()) return "blob";
  return process.env.VERCEL ? "none" : "local";
}

export async function saveEvent(event: GameEvent): Promise<boolean> {
  const body = JSON.stringify(event);
  const mode = storageMode();
  if (mode === "local") {
    await mkdir(path.dirname(LOCAL_FILE), { recursive: true });
    await appendFile(LOCAL_FILE, body + "\n");
    return true;
  }
  if (mode === "none") {
    console.warn("[alibi] playtest event not stored: connect a Vercel Blob store to save it.", event.type);
    return false;
  }
  const name = `${PREFIX}${event.at.replace(/[:.]/g, "-")}-${event.type}-${randomBytes(4).toString("hex")}.json`;
  try {
    await put(name, body, { access: "private", contentType: "application/json", addRandomSuffix: false });
  } catch {
    // A store created as public refuses private blobs; a random suffix keeps the URL unguessable.
    await put(name, body, { access: "public", contentType: "application/json", addRandomSuffix: true });
  }
  return true;
}

export async function loadEvents(): Promise<GameEvent[]> {
  if (storageMode() === "local") {
    const text = await readFile(LOCAL_FILE, "utf8").catch(() => "");
    return text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as GameEvent);
  }
  if (!hasBlob()) return [];
  const blobs: { pathname: string; url: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && blobs.length < 5000);

  const read = async (b: { pathname: string; url: string }): Promise<GameEvent | null> => {
    for (const access of ["private", "public"] as const) {
      try {
        const res = await get(b.pathname, { access });
        if (res && "stream" in res && res.stream) return (await new Response(res.stream).json()) as GameEvent;
      } catch {
        /* try the other access mode */
      }
    }
    return null;
  };
  const out: GameEvent[] = [];
  for (let i = 0; i < blobs.length; i += 25) {
    const batch = await Promise.all(blobs.slice(i, i + 25).map(read));
    out.push(...batch.filter((e): e is GameEvent => e !== null));
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/** Passcode for the results page: ADMIN_KEY if set, otherwise derived from the server secret (one-way). */
export function adminKey(): string {
  if (process.env.ADMIN_KEY?.trim()) return process.env.ADMIN_KEY.trim();
  // Trimmed: a key pasted into a dashboard often picks up a stray space or newline.
  const secret = (process.env.ALIBI_SECRET || process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY || "alibi-local-dev-secret").trim();
  return createHash("sha256").update(`alibi-admin:${secret}`).digest("hex").slice(0, 10);
}

export function deviceFrom(ua: string | null): string {
  if (!ua) return "unknown";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "other";
  const kind = /Mobi|iPhone|Android/.test(ua) ? "phone" : /iPad|Tablet/.test(ua) ? "tablet" : "desktop";
  return `${os} ${kind}`;
}
