import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

/**
 * One small interface over the two providers: "give me JSON matching this schema".
 * - GEMINI_API_KEY set     -> Google Gemini (the hackathon keys)
 * - else ANTHROPIC_API_KEY -> Claude
 * - neither                -> hasAI() is false and the game runs offline
 *
 * "strong" writes cases; "fast" plays suspects and gives hints.
 */
export type Tier = "strong" | "fast";

export function provider(): "gemini" | "anthropic" | null {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

export function modelFor(tier: Tier): string {
  if (provider() === "gemini") {
    // Flash-Lite by default: on the free tier it is the model that answers reliably in seconds
    // (Pro has no free quota; Flash often returns 503/504 under load). Override per tier with env vars.
    return tier === "strong"
      ? process.env.ALIBI_CASE_MODEL || "gemini-flash-lite-latest"
      : process.env.ALIBI_SUSPECT_MODEL || "gemini-flash-lite-latest";
  }
  return tier === "strong"
    ? process.env.ALIBI_CASE_MODEL || "claude-opus-5-5"
    : process.env.ALIBI_SUSPECT_MODEL || "claude-haiku-5-5";
}

export class LLMError extends Error {}

/** Tried in order when the main Gemini model is overloaded. All answer on the free tier. */
const GEMINI_BACKUPS = ["gemini-3.1-flash-lite", "gemini-flash-lite-latest"];

export async function structured<S extends z.ZodType>(
  tier: Tier,
  system: string,
  user: string,
  schema: S,
  maxTokens: number,
): Promise<z.infer<S>> {
  return provider() === "gemini" ? gemini(tier, system, user, schema, maxTokens) : claude(tier, system, user, schema, maxTokens);
}

/* ---------------- Gemini ---------------- */

let _gemini: GoogleGenAI | null = null;

function jsonSchema(schema: z.ZodType): unknown {
  // Gemini accepts a subset of JSON Schema; drop the "$schema" header Zod adds.
  const { $schema: _drop, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void _drop;
  return rest;
}

async function gemini<S extends z.ZodType>(tier: Tier, system: string, user: string, schema: S, maxTokens: number): Promise<z.infer<S>> {
  _gemini ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  // If a model is overloaded (503), rate-limited (429) or times out (504), try the next one.
  const models = [modelFor(tier), ...GEMINI_BACKUPS.filter((m) => m !== modelFor(tier))];
  let response;
  for (const [i, model] of models.entries()) {
    try {
      response = await _gemini.models.generateContent({
        model,
        contents: user,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema(schema),
          maxOutputTokens: maxTokens,
          // Keep thinking short on models that think (Flash-Lite doesn't): the case must fit in a loading screen.
          ...(model.includes("lite") ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          httpOptions: { timeout: tier === "strong" ? 25_000 : 12_000 },
        },
      });
      break;
    } catch (err) {
      const busy = err instanceof ApiError && [429, 500, 503, 504].includes(err.status);
      if (busy && i < models.length - 1) {
        console.warn(`[alibi] ${model} busy (${(err as ApiError).status}), trying ${models[i + 1]}`);
        continue;
      }
      if (err instanceof ApiError) throw new LLMError(`Gemini error ${err.status}: ${err.message.slice(0, 200)}`);
      throw new LLMError(`Gemini request failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (!response) throw new LLMError("No Gemini model answered.");
  const text = response.text;
  if (!text) throw new LLMError(`Gemini returned no text (finish reason: ${response.candidates?.[0]?.finishReason ?? "unknown"}).`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new LLMError("Gemini returned invalid JSON.");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new LLMError("Gemini's JSON did not match the schema.");
  return parsed.data;
}

/* ---------------- Claude ---------------- */

let _claude: Anthropic | null = null;

async function claude<S extends z.ZodType>(tier: Tier, system: string, user: string, schema: S, maxTokens: number): Promise<z.infer<S>> {
  _claude ??= new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    baseURL: process.env.ALIBI_ANTHROPIC_BASE_URL || "https://api.anthropic.com",
    maxRetries: 1,
  });
  const params = {
    model: modelFor(tier),
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user" as const, content: user }],
    output_config: { effort: "low" as const, format: betaZodOutputFormat(schema) },
  };

  let response;
  if (tier === "strong") {
    try {
      // Server-side fallback: if the model declines, the API retries on a fallback model in the same call.
      response = await _claude.beta.messages.parse({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    } catch (err) {
      // Some keys or proxies don't support the fallback beta: retry once without it.
      if (err instanceof Anthropic.BadRequestError) response = await _claude.beta.messages.parse(params);
      else throw err;
    }
  } else {
    response = await _claude.beta.messages.parse(params);
  }

  if (response.stop_reason === "refusal") throw new LLMError("The model declined.");
  if (response.stop_reason === "max_tokens") throw new LLMError("The model ran out of tokens.");
  if (!response.parsed_output) throw new LLMError("The model returned no parsable output.");
  return response.parsed_output as z.infer<S>;
}
