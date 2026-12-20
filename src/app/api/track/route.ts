import { deviceFrom, EventSchema, saveEvent } from "@/lib/telemetry";

/** Records one playtest event (sign-in, a finished case, or feedback). Never blocks the game. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = EventSchema.safeParse(body);
  if (!parsed.success) return Response.json({ ok: false, error: "Bad event" }, { status: 400 });
  const event = {
    ...parsed.data,
    at: new Date().toISOString(),
    device: deviceFrom(request.headers.get("user-agent")),
    country: request.headers.get("x-vercel-ip-country"),
  };
  try {
    const stored = await saveEvent(event);
    return Response.json({ ok: true, stored });
  } catch (e) {
    console.error("[alibi] could not store event", e);
    return Response.json({ ok: false, stored: false }, { status: 500 });
  }
}
