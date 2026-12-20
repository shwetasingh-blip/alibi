import { CaseFile, LevelConfig, TOPICS } from "./types";

/**
 * Game-logic checks on a case file. The LLM writes the case; this code decides
 * whether it is fair and solvable. Returns a list of problems (empty = valid).
 */
export function validateCase(file: CaseFile, cfg: LevelConfig): string[] {
  const problems: string[] = [];
  const ids = file.suspects.map((s) => s.id);
  const idSet = new Set(ids);

  if (file.suspects.length !== cfg.suspects) {
    problems.push(`Expected ${cfg.suspects} suspects, got ${file.suspects.length}.`);
  }
  if (idSet.size !== ids.length) problems.push("Suspect ids must be unique.");

  const culprits = file.suspects.filter((s) => s.isCulprit);
  if (culprits.length !== 1) problems.push(`Exactly one suspect must be the culprit (found ${culprits.length}).`);
  const culprit = culprits[0];
  if (culprit && culprit.id !== file.solution.culpritId) {
    problems.push("solution.culpritId must match the suspect marked isCulprit.");
  }

  for (const s of file.suspects) {
    const topics = new Set(s.facts.map((f) => f.topic));
    for (const t of TOPICS) {
      if (!topics.has(t)) problems.push(`${s.name} is missing a fact for topic "${t}".`);
    }
  }

  const isLie = (f: { claim: string; truth: string | null }) =>
    f.truth !== null && f.truth.trim() !== "" && f.truth.trim() !== f.claim.trim();

  if (culprit) {
    const alibi = culprit.facts.find((f) => f.topic === "alibi");
    if (!alibi || !isLie(alibi)) problems.push("The culprit's alibi must be a lie (claim differs from truth).");
  }

  // Innocent suspects tell the truth, except the Level 3 "second liar" with a minor secret.
  const innocentLiars = file.suspects.filter((s) => !s.isCulprit && s.facts.some(isLie));
  if (cfg.secondLiar) {
    if (innocentLiars.length !== 1) problems.push("Exactly one innocent suspect must lie about something minor.");
    else if (!innocentLiars[0].secret) problems.push("The innocent liar must have a secret explaining the lie.");
  } else if (innocentLiars.length > 0) {
    problems.push("Innocent suspects must not lie at this level.");
  }

  const clueIds = new Set(file.clues.map((c) => c.id));
  if (clueIds.size !== file.clues.length) problems.push("Clue ids must be unique.");
  if (file.clues.length < 3 || file.clues.length > 6) problems.push("A case needs 3 to 6 clues.");

  const proof = file.solution.proofClueIds;
  if (proof.length < 2) problems.push("At least two clues must prove the culprit.");
  for (const pid of proof) {
    const clue = file.clues.find((c) => c.id === pid);
    if (!clue) problems.push(`Proof clue "${pid}" does not exist.`);
    else if (culprit && clue.pointsTo !== culprit.id) problems.push(`Proof clue "${pid}" must point to the culprit.`);
    else if (clue.redHerring) problems.push(`Proof clue "${pid}" cannot be a red herring.`);
  }

  const herrings = file.clues.filter((c) => c.redHerring);
  if (herrings.length < cfg.redHerrings) problems.push(`Need at least ${cfg.redHerrings} red-herring clue(s).`);
  for (const h of herrings) {
    if (culprit && h.pointsTo === culprit.id) problems.push(`Red herring "${h.id}" must not point to the culprit.`);
  }

  for (const c of file.clues) {
    if (c.pointsTo !== null && !idSet.has(c.pointsTo)) problems.push(`Clue "${c.id}" points to an unknown suspect.`);
  }
  for (const e of file.timeline) {
    for (const k of e.knownBy) {
      if (k !== "all" && !idSet.has(k)) problems.push(`Timeline event at ${e.time} names unknown suspect "${k}".`);
    }
  }

  // Catchable: some innocent's true witness statement must exist, so questioning can expose the lie.
  const innocentWitness = file.suspects.some(
    (s) => !s.isCulprit && s.facts.some((f) => f.topic === "witness" && !isLie(f)),
  );
  if (!innocentWitness) problems.push("At least one innocent suspect needs a truthful witness statement.");

  return problems;
}
