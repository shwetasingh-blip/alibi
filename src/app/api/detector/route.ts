import { unseal } from "@/lib/seal";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  try {
    const v = unseal<{ caseId: string; truthful: boolean }>(String(body?.verdict));
    return Response.json({ truthful: v.truthful });
  } catch {
    return Response.json({ error: "Nothing to scan" }, { status: 400 });
  }
}
