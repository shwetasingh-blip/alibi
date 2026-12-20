import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * The server keeps no database: the case file travels with the browser, but encrypted
 * (AES-256-GCM). The player holds the sealed blob and sends it back with each request;
 * only the server can open it, so the culprit stays hidden even in dev tools.
 */
function key(): Buffer {
  // Any server-only secret works; the API keys are fallbacks so a deploy with just one key is still safe.
  const secret = process.env.ALIBI_SECRET || process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY || "alibi-local-dev-secret";
  return createHash("sha256").update(secret).digest();
}

export function seal(data: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal<T>(token: string): T {
  const raw = Buffer.from(token, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  return JSON.parse(text) as T;
}
