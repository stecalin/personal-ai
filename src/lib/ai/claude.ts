import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { serverEnv } from "@/lib/env";

/** Thrown when Claude can't be used (no key, no credits, invalid key). Callers degrade gracefully. */
export class ClaudeUnavailableError extends Error {
  constructor(reason: string) {
    super(`Claude isn't available: ${reason}`);
    this.name = "ClaudeUnavailableError";
  }
}

let client: Anthropic | null = null;
let disabledUntil = 0;
let lastReason = "";

function isUnavailable(err: unknown) {
  return (
    err instanceof Anthropic.AuthenticationError ||
    err instanceof Anthropic.PermissionDeniedError ||
    (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message))
  );
}

/** Runs fn with a Claude client; converts "no key / no credits" into ClaudeUnavailableError. */
export async function withClaude<T>(fn: (c: Anthropic) => Promise<T>): Promise<T> {
  const key = serverEnv().ANTHROPIC_API_KEY;
  if (!key) throw new ClaudeUnavailableError("ANTHROPIC_API_KEY is not set");
  // After a "no credits" failure, skip calls for a few minutes instead of failing every request.
  if (Date.now() < disabledUntil) throw new ClaudeUnavailableError(lastReason);
  client ??= new Anthropic({ apiKey: key, maxRetries: 2 });
  try {
    return await fn(client);
  } catch (err) {
    if (isUnavailable(err)) {
      lastReason = /credit/i.test(String((err as Error).message)) ? "the API account has no credits" : "the API key was rejected";
      disabledUntil = Date.now() + 5 * 60_000;
      throw new ClaudeUnavailableError(lastReason);
    }
    throw err;
  }
}
