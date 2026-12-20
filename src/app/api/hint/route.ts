import { hasAI, hintAI, offlineHint } from "@/lib/ai";
import { openCase } from "@/lib/caseStore";
import { QA } from "@/lib/types";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  let stored;
  try {
    stored = openCase(body?.sealed);
  } catch {
    return Response.json({ error: "This case could not be opened." }, { status: 400 });
  }
  const hintsUsed = Number(body.hintsUsed) || 0;
  const transcripts: Record<string, QA[]> = body.transcripts && typeof body.transcripts === "object" ? body.transcripts : {};

  let hint: string | undefined;
  if (hasAI()) {
    try {
      hint = await hintAI(stored.file, transcripts, hintsUsed);
    } catch (err) {
      console.error("[alibi] hint failed:", err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ hint: hint ?? offlineHint(stored.file, hintsUsed) });
}
