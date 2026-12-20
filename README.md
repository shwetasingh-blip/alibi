# Alibi: Catch the Liar

A short mobile detective game. Each level is a new case; AI-played suspects tell their stories and the culprit lies. Question them, find the contradiction, then accuse the culprit **and** the clue that proves it.

## Run it

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (or ANTHROPIC_API_KEY) and ALIBI_SECRET
npm run dev
```

`src/lib/llm.ts` picks the provider: Gemini if `GEMINI_API_KEY` is set, else Claude if `ANTHROPIC_API_KEY` is set. If a Gemini model is overloaded (503/429/504) it tries a backup model; if every AI call fails, that answer or case falls back to offline. With no API key at all, the game runs in **offline mode**: six pre-written cases (two per level) and keyword-matched suspect answers. Add `?debug=1` to the URL to see, under each answer, whether it came from the AI and which case-file chunks retrieval picked.

`npm run try-ai -- 2` runs a live AI test for a level (generates and validates a case, questions suspects, tries a prompt-injection, gets a hint). `npm run check` checks every offline case against the validator and runs retrieval spot checks.

## How the AI is built in

| Part | File | What it does |
|---|---|---|
| Case Generator (LLM: Gemini Flash-Lite, or `claude-opus-5-5`) | `src/lib/ai.ts` → `generateCase` | Writes a full case file as structured JSON (schema in `src/lib/types.ts`), with difficulty passed in. |
| Validator (code) | `src/lib/validate.ts` | Exactly one culprit, culprit's alibi is a lie, ≥2 proof clues that point to them, red herrings never point at the culprit, an innocent witness contradicts the culprit. Bad case → one repair attempt with the problems listed → else an offline case. |
| Suspect Agents (LLM: Gemini Flash-Lite, or `claude-haiku-5-5`) | `src/lib/ai.ts` → `suspectReplyAI` | Answers in character from retrieved facts only. Returns `{reply, truthful}`; the truth flag powers the Lie Detector. A guard stops the culprit from confessing. |
| Case-file retrieval (RAG) | `src/lib/retrieval.ts` | Splits the case into chunks, keeps only what *this* suspect may know (own facts, events they witnessed, public clues, own past answers), scores them against the question (rare-word overlap + time, name and topic matches) and puts the top 5 plus pinned persona/alibi/last answers in the prompt. Innocent suspects never receive the culprit's identity, so it can't leak. |
| Adaptive difficulty (code) | `src/lib/scoring.ts` | A skill score moves with results (fast clean solves up, wrong accusations down) and shifts how careful the next culprit is. |
| Hint helper (LLM) | `src/lib/ai.ts` → `hintAI` | One nudge, never names the culprit (filtered in code). |

Case files are encrypted (AES-256-GCM, `src/lib/seal.ts`) before they reach the browser, so the culprit can't be read from dev tools. The accusation is checked by code, never by the LLM.

## Deploy on Vercel

Import the repo on Vercel and set `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) as an environment variable. Optionally set `ALIBI_SECRET` (any long random string) to encrypt case files with a key separate from the API key.
