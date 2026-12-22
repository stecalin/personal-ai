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
| `npm run test:ingest` | End-to-end ingestion check (throwaway user) |
| `npm run test:chat` | Retrieval, prompt hardening, no-credits path |
| `npm run test:style` | Style analyzer + profile refresh |
| `npm run test:data` | Memory manager, export, delete-everything |

## Feeding your AI (ingestion)

Supported: `.txt` `.md` `.docx` `.pdf`, emails (`.eml`, `.mbox`), chats (WhatsApp `.txt` export, `.json`, `.csv`) and the Memory journal. Each upload has a category and "Knowledge" / "Writing style" toggles. Emails you sent and chat messages from you (matched by the names/emails you enter) become writing-style samples.

**Why a job table + `after()`:** the browser uploads the file straight to a private Supabase Storage bucket, then `POST /api/uploads` records it and creates an `ingestion_jobs` row. Processing runs in the same Vercel function right after the response (`after()` from `next/server`), so there's no extra service to run or pay for. The job table makes it durable enough: chunk indices are deterministic, so a job that times out resumes where it stopped (`/api/jobs/run`, called when you open the Feed page or press Retry, up to 3 attempts).

```mermaid
flowchart LR
  B[Browser] -- file --> S[(Storage: uploads/&lt;user&gt;/…)]
  B -- POST /api/uploads --> R[Route handler]
  R --> J[(ingestion_jobs)]
  R -. after() .-> P[Pipeline]
  P --> X[Extract text\npdf/docx/eml/mbox/chat]
  X --> C[Chunk ~600 tokens\n80 overlap]
  C --> E[Embed\nVoyage voyage-3.5 · 1024d]
  E --> M[(memory_chunks\npgvector)]
  C --> F[Claude: extract facts\noptional]
  F --> FT[(facts)]
  P --> G[(growth_events, XP)]
  J & G -. Realtime .-> B
```

**Claude is optional.** Without an Anthropic key that has credits, uploads still get embedded and stored; fact extraction is skipped and the upload shows "facts paused (Claude unavailable)".

**Voyage free tier:** without a payment method Voyage allows about 3 requests and 10K tokens per minute, so the pipeline sends small batches and waits on rate limits. Large files work but take a while (~2,500 words per minute).

Scripts: `npm run test:ingest` runs a journal entry, a WhatsApp chat and an email through the real pipeline with a throwaway user.

## Chat

Each message: embed the question (Voyage, `input_type: query`) → `match_memory_chunks` + `match_facts` (RLS applies) → prompt = base persona + mode + style profile (system, cached) and retrieved memories in `<memories>` tags on the latest user turn → stream Claude's reply as NDJSON → save it with its sources. Modes: **Talk to me** (assistant that knows you) and **Be me** (first person, your voice, guided by your writing samples). Uploaded content is always treated as data: the system prompt says so, and stored text can't close the delimiter tags.

```mermaid
flowchart LR
  Q[Your message] --> E[Embed query]
  E --> V[(pgvector search\nchunks + facts)]
  V --> P[Prompt: persona + mode + style\n+ &lt;memories&gt;]
  H[(Recent history)] --> P
  P --> C[Claude Sonnet 5.5\nstreaming]
  C --> UI[Chat + 'What I remembered']
  C --> DB[(messages)]
```

Without Claude credits the chat still searches your memories and shows what it found, with a notice instead of a reply. `npm run test:chat` checks retrieval, prompt hardening and the no-credits path.

## Style profile & Write Like Me

Your style profile is computed from every chunk marked as a writing sample (emails you sent, your chat messages, documents with "Writing style" ticked, and drafts you edit in the studio).

- **Free heuristics** (`src/lib/style/analyze.ts`): sentence length, greetings, sign-offs, emoji, "!!", "...", lowercase habits, contractions, repeated phrases → plain-language lines like *"You sign off with "Best," and use "!!" a lot."*
- **Claude (optional)** adds tone, vocabulary, quirks and do/avoid rules, at most once every 15 minutes.
- The profile is injected into **Be me** chat and the **Write like me** studio (Email, Text, Social post, Reply). Studio buttons: Copy, Regenerate, More like me, More formal, Shorter.
- **Feedback loop:** 👍/👎 on drafts and chat replies (+XP). Saving an edited draft stores it as a new style sample and refreshes the profile.

`npm run test:style` checks the analyzer and the profile refresh with a throwaway user.

## Growth dashboard

Home shows level/XP (Newborn → Twin), stats from one `growth_stats()` SQL call, a knowledge graph (facts as people/places/topics; without Claude it grows from your categories and sources), a timeline, the style card, a writing-style match score (an **estimate**: sample volume, source variety and 👍 rate) and knowledge coverage by category. It all updates live through Supabase Realtime, with a level-up celebration. Graph colors use a palette validated for color-blind readers on both cream and night backgrounds.

## Memory manager & privacy

- **/memory**: Facts, Memories and Uploads tabs with search and paging. Edit a fact (re-embedded on save), "Forget this" on any fact or memory, or delete an upload with its file and everything learned from it (foreign keys cascade). Removing writing samples recomputes the style profile.
- **Export my data** (Settings): a zip of every table as JSON (embeddings omitted) plus your original files, built with your own RLS-scoped client.
- **Delete everything** (Settings, type your AI's name): removes your storage files, then your auth user, which cascades to every table.
- **/privacy**: what's stored, where, which providers process it (Voyage for embeddings, Anthropic for Claude features), no trackers, and your controls.

`npm run test:data` checks edit/forget, cascade deletes, the export contents and delete-everything with a throwaway user.

## Security

- Secrets live only in `.env.local` / Vercel env. The service-role and Anthropic keys are only read in server code (`server-only` imports).
- Every table has Row Level Security; uploads go to a private per-user storage folder.
- **Rate limits** (per user, stored in the `rate_limits` table via `check_rate_limit()` so they hold across serverless instances): chat 10/min and 150/h, uploads and journal entries 40/h, writing 15/min, feedback 30/min, stats 60/min, job resumes 20/min, exports 3/h, account deletion attempts 5/h.

## Roadmap

Architecture diagrams, cost notes and the Vercel deployment guide are added as phases land.
