import { timingSafeEqual } from "node:crypto";
import { adminKey, loadEvents, storageMode } from "@/lib/telemetry";

export const maxDuration = 60;

/** Returns every playtest event to the results page. Needs the passcode in a header. */
export async function POST(request: Request) {
  const given = Buffer.from(request.headers.get("x-admin-key") ?? "");
  const want = Buffer.from(adminKey());
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return Response.json({ error: "Wrong passcode" }, { status: 401 });
  }
  const events = await loadEvents();
  return Response.json({ storage: storageMode(), events });
}
