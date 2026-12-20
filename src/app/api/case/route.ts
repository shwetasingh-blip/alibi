import { createCase, sealCase } from "@/lib/caseStore";
import { toView } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const level = Number(body.level) || 1;
  const carefulness = Number(body.carefulness) || 1;
  const avoidTitles: string[] = Array.isArray(body.avoidTitles) ? body.avoidTitles.slice(0, 10).map(String) : [];
  const avoidKeys: string[] = Array.isArray(body.avoidKeys) ? body.avoidKeys.slice(0, 10).map(String) : [];

  const { stored, fallbackKey } = await createCase(level, carefulness, avoidTitles, avoidKeys);
  return Response.json({ view: toView(stored), sealed: sealCase(stored), fallbackKey, carefulness: stored.carefulness });
}
