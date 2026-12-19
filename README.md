# MyAI — Build an AI that knows you

MyAI lets you create a personal AI (e.g. **SteveAI**), feed it your own writing, emails, messages and memories, and watch it grow. It answers questions about your life and writes in your voice.

It does **not** train a model. Each AI is Claude + a base persona + memory retrieval (pgvector) + a learned style profile. See `PERSONAL_AI_SPEC.md` for the full spec.

> Screenshots: _coming soon_

## Tech stack

Next.js 16 (App Router, TypeScript) · Tailwind CSS v4 + shadcn/ui · Supabase (Auth, Postgres + pgvector, Storage, Realtime) · Anthropic API (Claude Sonnet 5.5) · Voyage AI embeddings (swappable) · Vercel.

## Project structure

```
src/
  app/                 Routes (App Router)
  components/ui/       shadcn/ui components
  components/          App components (theme toggle, providers…)
  lib/supabase/        Browser, server, admin and proxy Supabase clients
  lib/ai/              Claude config and prompt building
  lib/bases/           Base persona system prompts
  lib/ingest/          Parsing, chunking, embedding pipeline
  lib/env.ts           Server-only env validation
  proxy.ts             Refreshes the Supabase session (Next 16 "proxy", formerly middleware)
supabase/migrations/   SQL migrations (tables, RLS, pgvector)
tests/                 Unit + RLS tests
```

## Local setup

1. **Install:** Node 20+, then `npm install`.
2. **Supabase project:** create one at <https://supabase.com/dashboard>. Copy the Project URL, `anon` key and `service_role` key from *Project Settings → API*.
3. **Env vars:** `cp .env.example .env.local` and fill in the values. `.env.local` is git-ignored; never commit it.
4. **API keys:**
   - Anthropic: <https://platform.claude.com> → API keys.
   - Voyage AI: <https://dash.voyageai.com> → API keys (or set `EMBEDDINGS_PROVIDER=openai` and `OPENAI_API_KEY`).
5. **Database:**
   - In Supabase → *Database → Extensions*, enable **vector** (pgvector).
   - In Supabase → *Connect*, copy the **Session pooler** URI into `.env.local` as `SUPABASE_DB_URL`.
   - Run `npm run db:push` to apply everything in `supabase/migrations/` (tables, RLS policies, private `uploads` bucket, realtime).
   - Run `npm run test:rls` to prove users can only see their own data (creates and deletes two throwaway users).
6. **Auth:** in Supabase → *Authentication → URL Configuration*, set Site URL to `http://localhost:3000` and add `http://localhost:3000/**` to Redirect URLs. Email confirmation is on by default; Supabase's built-in mailer sends only a few emails per hour, so for local testing you can turn off *Confirm email* under *Authentication → Sign In / Providers → Email*.
   Google login (optional): enable the Google provider in Supabase, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
7. **Run:** `npm run dev` → <http://localhost:3000>.

The app runs without Supabase keys (auth is skipped) so you can see the scaffold right away.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build + typecheck |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types + `tsc` |
| `npm run db:push` | Apply SQL migrations to your Supabase project |
| `npm run test:rls` | Two-user Row Level Security check against your project |

## Security

- Secrets live only in `.env.local` / Vercel env. The service-role and Anthropic keys are only read in server code (`server-only` imports).
- Every table will have Row Level Security; uploads go to a private bucket with signed URLs.

## Roadmap

Architecture diagrams, cost notes and the Vercel deployment guide are added as phases land.
