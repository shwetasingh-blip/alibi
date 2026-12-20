import { hasAI, offlineReply, suspectReplyAI } from "@/lib/ai";
import { openCase } from "@/lib/caseStore";
import { seal } from "@/lib/seal";
import { QA, Topic, TOPICS } from "@/lib/types";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "bad request" }, { status: 400 });

  let stored;
  try {
    stored = openCase(body.sealed);
  } catch {
    return Response.json({ error: "This case could not be opened. Start a new case." }, { status: 400 });
  }
  const suspect = stored.file.suspects.find((s) => s.id === body.suspectId);
  if (!suspect) return Response.json({ error: "Unknown suspect" }, { status: 400 });

  const question = String(body.question ?? "").trim().slice(0, 400);
  if (!question) return Response.json({ error: "Ask a question" }, { status: 400 });
  const topic: Topic | undefined = TOPICS.includes(body.topic) ? body.topic : undefined;
  const history: QA[] = (Array.isArray(body.history) ? body.history : [])
    .slice(-12)
    .map((h: QA) => ({ q: String(h.q).slice(0, 400), a: String(h.a).slice(0, 600) }));

  let answer;
  if (hasAI()) {
    try {
      answer = await suspectReplyAI(stored.file, suspect, history, question, stored.carefulness);
    } catch (err) {
      console.error("[alibi] suspect reply failed:", err instanceof Error ? err.message : err);
    }
  }
  answer ??= offlineReply(stored.file, suspect, history, question, topic);

  return Response.json({
    reply: answer.reply,
    source: answer.source,
    // Sealed so the Lie Detector can check it later without the browser knowing the answer now.
    verdict: seal({ caseId: stored.id, truthful: answer.truthful }),
    // Labels only (no content), for the debug view that shows what retrieval picked.
    retrieved: [...answer.retrieval.pinned, ...answer.retrieval.retrieved].map((c) => c.label),
  });
}
