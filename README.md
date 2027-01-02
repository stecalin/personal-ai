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
| `npm test` | Unit tests: chunking, parsing, prompt building, levels (no network, no keys) |
| `npm run test:rls` | Two-user Row Level Security check against your project |
| `npm run test:ingest` | End-to-end ingestion check (throwaway user) |
| `npm run test:chat` | Retrieval, prompt hardening, no-credits path |
| `npm run test:style` | Style analyzer + profile refresh |
| `npm run test:data` | Memory manager, export, delete-everything |
| `npm run test:chats` | Chat sidebar: pin, rename, delete |
| `npm run test:search` | Memory search API (needs `npm run dev` running) |
| `npm run test:achievements` | Badges are granted once, XP once, users can't award themselves |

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

## Achievements (free)

22 badges (bronze +15 XP, silver +40, gold +100) for uploads, words, journal streaks, people, chats, feedback, studio edits, topics and levels. Definitions live in `src/lib/achievements.ts` (never rename a key). The server grants them after imports and feedback, and when the profile opens. Users can read their badges but can't write them. See the Badges tab on the profile.

## People, search, imports and unlockables (all free)

- **Import connectors:** the Feed accepts app exports and explains how to get each one. Instagram and Messenger (`.zip` or `message_1.json`, with Meta's broken accents repaired), WhatsApp (`.zip`/`.txt`), Telegram (`result.json`), Discord (data package `.zip`, `messages.csv`, or DiscordChatExporter JSON), iMessage (`imessage-exporter` text), Android SMS (SMS Backup & Restore `.xml`) and Gmail (Takeout `.mbox`). Zips are unpacked on the server; only text entries are read, with limits on entry count and total size.
- **People cards** (`/people`): ingestion records everyone you chat or email with, plus known names mentioned in journals, in a `people` table (mention counts, first/last seen, apps). Add notes, relationship and nicknames, merge duplicates, or hide someone. Each card lists the memories that mention them.
- **Memory search** (`/search`): meaning-based search with Voyage embeddings plus exact keyword hits, with topic/source filters. If the embedding provider is rate-limited it falls back to keyword search.
- **Unlockable looks:** 12 original costume cats and extra themes/accents unlock from levels 2-10. Rules live in `src/lib/avatars.ts` and are enforced in the database by `unlock_level()` and a trigger on `ais`.

## Security

- Secrets live only in `.env.local` / Vercel env. The service-role and Anthropic keys are only read in server code (`server-only` imports).
- Every table has Row Level Security; uploads go to a private per-user storage folder.
- **Rate limits** (per user, stored in the `rate_limits` table via `check_rate_limit()` so they hold across serverless instances): chat 10/min and 150/h, uploads and journal entries 40/h, writing 15/min, feedback 30/min, stats 60/min, job resumes 20/min, exports 3/h, account deletion attempts 5/h.

## Testing

- **`npm test`**: fast unit tests in `tests/` (Node's built-in test runner through `tsx`, no extra dependencies). They cover the chunker (size limits, overlap, no cut words, no lost content), every parser (WhatsApp, JSON/CSV chats, `.eml` with quoted replies, journal), the sanitizer, prompt building (modes, cache-stable system prompt, tag-escape hardening) and XP levels. No keys or network needed.
- **`npm run test:rls`**: the isolation test. It creates two throwaway users against your real Supabase project and proves user B can't read, insert into, update or attach to user A's AIs, uploads, memories, facts or conversations, can't upload into A's storage folder, can't set their own XP, and that a signed-out client sees nothing. Both users are deleted afterwards.
- `test:ingest`, `test:chat`, `test:style`, `test:data`: end-to-end smoke tests against your project (each uses a throwaway user). They pass without Anthropic credits; Claude-only steps report `claude_unavailable`.

Run `npm test && npm run lint && npm run build` before deploying.

## Deploying (Vercel + Supabase)

Everything below fits in the free tiers.

1. **Supabase:** use the project from *Local setup* (migrations applied with `npm run db:push`, `npm run test:rls` passing).
2. **Push to GitHub**, then at <https://vercel.com/new> import the repo. The framework is detected as Next.js; keep the default build command.
3. **Environment variables** (Vercel → *Settings → Environment Variables*, Production and Preview):

   | Name | Notes |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key (safe in the browser; RLS protects data) |
   | `SUPABASE_SERVICE_ROLE_KEY` | **secret**, server only |
   | `ANTHROPIC_API_KEY` | optional; without it chat/write show a friendly "Claude unavailable" message |
   | `EMBEDDINGS_PROVIDER` | `voyage` (default) or `openai` |
   | `VOYAGE_API_KEY` / `OPENAI_API_KEY` | whichever provider you chose |
   | `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | optional, `true` to show Google login |

   `SUPABASE_DB_URL` isn't needed on Vercel; it's only for `db:push` from your machine.
4. **Deploy.** Then in Supabase → *Authentication → URL Configuration* set **Site URL** to your Vercel URL (e.g. `https://myai.vercel.app`) and add `https://myai.vercel.app/**` (and `https://*-<your-team>.vercel.app/**` for preview deploys) to Redirect URLs. For Google login, add the same callback in the Google Cloud console.
5. **Email:** Supabase's built-in mailer is heavily rate-limited. For real users, add a custom SMTP sender under *Authentication → Emails → SMTP* (many providers have a free tier).
6. **Check it:** sign up, finish onboarding, upload a small `.txt`, and watch it reach *done* in the Feed.

Notes:
- Uploads and ingestion run in Route Handlers with `after()` and `maxDuration` up to 300 s, which Vercel allows on the free plan. Big files resume through `/api/jobs/run` if a function times out.
- Vercel's free Hobby plan is for personal, non-commercial projects.
- A free Supabase project pauses after a week without activity; open the dashboard to resume it.
- Rotate any key that was ever pasted somewhere public, then update it in Vercel and redeploy.

## Costs

Prices at the time of writing; check each provider's pricing page.

| Piece | Free tier | What uses it |
|---|---|---|
| Vercel Hobby | free | hosting |
| Supabase Free | 500 MB database, 1 GB file storage, 50K monthly users | auth, data, vectors, uploads |
| Voyage `voyage-3.5` | first 200M tokens free, then about $0.06 per 1M | embedding uploads and each chat question |
| Claude `claude-sonnet-5-5` | none (needs prepaid credits) | chat, Write Like Me, fact extraction, style enrichment |

Rough Claude cost with credits ($2 per 1M input tokens, $10 per 1M output, cached system prompt reads $0.10 per 1M):
- **Chat message:** ~4K input + ~400 output tokens ≈ **$0.01**.
- **Write Like Me draft:** similar, ≈ $0.01-0.02.
- **Fact extraction:** capped at 48 chunks per upload (~30K input tokens) ≈ **$0.06-0.10 per upload**.
- **Style enrichment:** at most once every 15 minutes per AI, ≈ $0.01 each.

The app is built to run with **no Claude credits at all**: uploads, embeddings, memory search, the heuristic style profile, the growth dashboard, the memory manager and export all work. Only the Claude features show a "Claude unavailable" notice, and calls back off for 5 minutes after a credit or key error. Rate limits cap what one user can spend.

Storage math: one 600-token chunk with its 1024-dim vector is about 5-6 KB, so the free 500 MB database holds roughly 80K chunks (tens of millions of words).
