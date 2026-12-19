import "server-only";
import { z } from "zod";

const schema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().optional(), // optional: Claude features degrade gracefully without it
  VOYAGE_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  EMBEDDINGS_PROVIDER: z.enum(["voyage", "openai"]).default("voyage"),
});

let cached: z.infer<typeof schema> | null = null;

/** Server-only secrets, validated on first use. Never import from client code. */
export function serverEnv() {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Missing or invalid env vars: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}. See .env.example.`);
    }
    cached = parsed.data;
  }
  return cached;
}
