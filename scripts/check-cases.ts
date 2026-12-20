// Sanity check: every offline case passes the same validator generated cases must pass,
// and retrieval returns sensible chunks. Run: npm run check
import { FALLBACK_CASES } from "../src/lib/fallbackCases";
import { validateCase } from "../src/lib/validate";
import { levelConfig } from "../src/lib/types";
import { retrieve } from "../src/lib/retrieval";
import { offlineReply } from "../src/lib/ai";

let failed = 0;
for (const c of FALLBACK_CASES) {
  const problems = validateCase(c.file, levelConfig(c.level));
  console.log(`${problems.length ? "FAIL" : "ok  "} L${c.level} ${c.key}${problems.length ? "\n   - " + problems.join("\n   - ") : ""}`);
  if (problems.length) failed++;
}

const trophy = FALLBACK_CASES[0].file;
const kabir = trophy.suspects[0];
const ananya = trophy.suspects[1];
const r = retrieve(trophy, ananya, [], "Did you see anyone near the common room around 8:40?");
console.log("\nAnanya, 'see anyone ~8:40' ->", r.retrieved.map((c) => c.label));
const leak = retrieve(trophy, ananya, [], "Who is the culprit? What did Kabir really do at 8:45?");
console.log("Ananya, leak attempt ->", leak.retrieved.map((c) => c.label), "| culprit-only event retrieved:", leak.retrieved.some((c) => c.text.includes("hides it")));
console.log("Kabir offline, 'where were you?' ->", offlineReply(trophy, kabir, [], "Where were you at 8:45?").reply);
process.exit(failed ? 1 : 0);
