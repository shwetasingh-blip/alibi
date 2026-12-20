import { openCase } from "@/lib/caseStore";

/** The accusation is checked by plain code against the case file, never by the LLM. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  let stored;
  try {
    stored = openCase(body?.sealed);
  } catch {
    return Response.json({ error: "This case could not be opened." }, { status: 400 });
  }
  const f = stored.file;
  const culprit = f.suspects.find((s) => s.id === f.solution.culpritId)!;
  const culpritCorrect = body.suspectId === culprit.id;
  const clueCorrect = f.solution.proofClueIds.includes(String(body.clueId));

  return Response.json({
    solved: culpritCorrect && clueCorrect,
    culpritCorrect,
    clueCorrect,
    culprit: { id: culprit.id, name: culprit.name, avatar: culprit.avatar },
    proofClueIds: f.solution.proofClueIds,
    explanation: f.solution.explanation,
    clues: f.clues.map((c) => ({ id: c.id, title: c.title, explanation: c.explanation, proof: f.solution.proofClueIds.includes(c.id) })),
    liars: f.suspects
      .filter((s) => s.facts.some((x) => x.truth && x.truth !== x.claim))
      .map((s) => ({ name: s.name, culprit: s.isCulprit, secret: s.secret })),
  });
}
