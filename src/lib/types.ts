import { z } from "zod";

/**
 * The case file: the single source of truth for one case.
 * It is written by the Case Generator (LLM) or taken from the offline set,
 * checked by validateCase(), then sealed (encrypted) before it reaches the browser,
 * so the player can never read the culprit from the network tab.
 */

export const TOPICS = ["alibi", "witness", "motive", "item"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABELS: Record<Topic, string> = {
  alibi: "Where were you at the time?",
  witness: "Did you see anyone else?",
  motive: "How do you feel about what happened?",
  item: "When did you last see it?",
};

export const FactSchema = z.object({
  topic: z.enum(TOPICS),
  /** What this suspect says when asked about the topic. */
  claim: z.string(),
  /** What really happened, when the claim is a lie. null means the claim is true. */
  truth: z.string().nullable(),
});

export const SuspectSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  avatar: z.string(),
  personality: z.string(),
  /** The short statement every player reads on the suspect card. */
  opening: z.string(),
  isCulprit: z.boolean(),
  facts: z.array(FactSchema),
  /** Level 3: a minor, non-criminal thing an innocent suspect lies about. */
  secret: z.string().nullable(),
});

export const TimelineEventSchema = z.object({
  time: z.string(),
  event: z.string(),
  /** Suspect ids who know about this event, or "all" for public knowledge. */
  knownBy: z.array(z.string()),
});

export const ClueSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  /** Suspect id this clue implicates, or null. */
  pointsTo: z.string().nullable(),
  redHerring: z.boolean(),
  /** Shown after the case: why this clue matters (or why it misleads). */
  explanation: z.string(),
});

export const CaseFileSchema = z.object({
  title: z.string(),
  setting: z.string(),
  item: z.string(),
  crime: z.string(),
  timeOfCrime: z.string(),
  suspects: z.array(SuspectSchema),
  timeline: z.array(TimelineEventSchema),
  clues: z.array(ClueSchema),
  solution: z.object({
    culpritId: z.string(),
    proofClueIds: z.array(z.string()),
    explanation: z.string(),
  }),
});

export type Fact = z.infer<typeof FactSchema>;
export type Suspect = z.infer<typeof SuspectSchema>;
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
export type Clue = z.infer<typeof ClueSchema>;
export type CaseFile = z.infer<typeof CaseFileSchema>;

/** A sealed case also remembers its id and difficulty so later calls can use them. */
export type StoredCase = {
  id: string;
  level: number;
  carefulness: number;
  source: "ai" | "offline";
  file: CaseFile;
};

/** What the browser is allowed to see. No culprit, no truths, no secrets. */
export type PublicSuspect = {
  id: string;
  name: string;
  role: string;
  avatar: string;
  opening: string;
};
export type PublicClue = { id: string; title: string; detail: string };
export type CaseView = {
  id: string;
  title: string;
  setting: string;
  item: string;
  crime: string;
  timeOfCrime: string;
  suspects: PublicSuspect[];
  clues: PublicClue[];
  source: "ai" | "offline";
};

export type QA = { q: string; a: string };

export type LevelConfig = {
  level: number;
  name: string;
  suspects: number;
  questions: number;
  redHerrings: number;
  secondLiar: boolean;
  timerSeconds: number | null;
  baseCarefulness: number;
};

export const LEVELS: LevelConfig[] = [
  { level: 1, name: "Rookie", suspects: 3, questions: 10, redHerrings: 0, secondLiar: false, timerSeconds: null, baseCarefulness: 1 },
  { level: 2, name: "Inspector", suspects: 4, questions: 8, redHerrings: 1, secondLiar: false, timerSeconds: null, baseCarefulness: 2 },
  { level: 3, name: "Chief", suspects: 5, questions: 6, redHerrings: 1, secondLiar: true, timerSeconds: 180, baseCarefulness: 3 },
];

export function levelConfig(level: number): LevelConfig {
  return LEVELS[Math.min(Math.max(level, 1), LEVELS.length) - 1];
}

export function toView(c: StoredCase): CaseView {
  const f = c.file;
  return {
    id: c.id,
    title: f.title,
    setting: f.setting,
    item: f.item,
    crime: f.crime,
    timeOfCrime: f.timeOfCrime,
    suspects: f.suspects.map(({ id, name, role, avatar, opening }) => ({ id, name, role, avatar, opening })),
    clues: f.clues.map(({ id, title, detail }) => ({ id, title, detail })),
    source: c.source,
  };
}
