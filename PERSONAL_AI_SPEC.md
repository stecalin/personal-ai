# Build: "MyAI" — a Personal AI Builder Web App

You are building a full-stack web app where users create their own personal AI, pick a starting base, feed it their own data, and watch it "grow" in real time. Example: Steve signs up, creates **SteveAI**, uploads his writing, emails, messages and personal memories, and SteveAI can then answer questions about Steve's life and write emails/messages in Steve's voice.

Read this whole spec first, then make a plan, then build it in phases. Commit after each phase with a clear message. Ask me before installing anything paid or making irreversible changes.

---

## Core concept (important — read carefully)

We are NOT training a model from scratch. Each personal AI is:

1. **A base model** (Claude via the Anthropic API) + **a base persona** (system prompt) chosen at creation.
2. **Memory via RAG**: user data is chunked, embedded, and stored in a vector DB (pgvector). On every chat, retrieve the most relevant chunks and include them in the prompt.
3. **A style profile**: an LLM analyzes the user's writing samples and produces a structured profile (tone, vocabulary, sentence length, punctuation habits, greetings/sign-offs, common phrases, emoji use). This profile is injected into the system prompt for "write like me" tasks. Recompute it as more writing is uploaded.
4. **A "growth" layer**: metrics and visuals that update live as data is ingested, so users feel their AI evolving.

---

## Tech stack

- **Next.js 14+ (App Router) + TypeScript**
- **Tailwind CSS + shadcn/ui** for UI
- **Supabase**: Auth (email + Google), Postgres, Storage (uploaded files), Realtime (live growth updates)
- **pgvector** in Supabase for embeddings
- **Anthropic API** (Claude) for chat, style analysis, and memory extraction. Use the latest Claude Sonnet model — check the Anthropic docs for the current model ID rather than guessing.
- **Embeddings**: Voyage AI (Anthropic's recommended embeddings partner) — make the embedding provider swappable behind one interface (`lib/embeddings.ts`) so OpenAI embeddings can be dropped in instead.
- **Streaming** responses via the Vercel AI SDK or the Anthropic SDK's streaming
- Deploy target: **Vercel**
- All secrets in `.env.local`; provide `.env.example`. Never commit secrets.

---

## Features (MVP)

### 1. Auth & onboarding
- Sign up / log in (Supabase Auth).
- Onboarding: name your AI (default "{FirstName}AI"), pick an avatar/color.
- **Consent checkbox (required):** "I confirm this AI is based on myself and the data I upload is mine or I have permission to use it." Store the timestamp. Show a short notice that the app is for building an AI of *yourself*, not impersonating others.

### 2. Choose a starting base
Four bases, each a system-prompt template stored in `lib/bases/`:
- **Regular AI** — friendly general assistant
- **Math AI** — step-by-step problem solving, shows work, LaTeX rendering (KaTeX)
- **Science AI** — explains concepts, cites reasoning, encourages curiosity
- **English AI** — writing, grammar, essays, literature, editing

The base can be changed later from settings. The personal memory + style profile layer sits on top of whichever base is chosen.

### 3. Data import ("Feed your AI")
Upload page with drag-and-drop. Support:
- `.txt`, `.md`, `.docx`, `.pdf`
- Email exports: `.mbox` and `.eml` (parse sender/recipient/subject/body; mark emails *the user sent* as writing-style samples)
- Chat exports: WhatsApp `.txt` export, generic `.json`/`.csv` messages (mark the user's own messages as style samples)
- A **"Memory journal"** form: user types memories/life facts directly (e.g. "My dog's name is Max", "I grew up in Brooklyn"), with optional date and category (family, work, school, hobbies, health, goals, other)

Each upload gets a category tag and a toggle: "Use for knowledge", "Use for writing style", or both.

### 4. Ingestion pipeline
For each upload (run as a background job — use a Supabase Edge Function, a Next.js route handler with a job table, or Inngest; pick the simplest reliable option and explain your choice):
1. Store raw file in Supabase Storage (private bucket, per-user folder).
2. Extract text.
3. Chunk (~500–800 tokens, with overlap), keep metadata (source, date, type, category).
4. Embed and insert into `memory_chunks` (pgvector).
5. **Fact extraction**: ask Claude to pull out durable facts about the user (people, places, preferences, events, dates) into a `facts` table as structured rows — these power the knowledge graph.
6. If marked as style samples, queue a **style profile refresh**.
7. Update job status + growth metrics; emit Realtime events at each step so the UI animates.

Handle large files gracefully (progress %, batching, retries, clear errors).

### 5. Chat with your AI
- ChatGPT-style interface, streaming responses, chat history saved per conversation.
- On each message: embed query → retrieve top-k chunks + relevant facts → build prompt (base persona + style profile + retrieved memories + conversation) → stream Claude's reply.
- Show a small expandable "What I remembered" panel under answers listing the sources used.
- If the AI doesn't know something, it should say so rather than make it up.
- Mode toggle: **"Talk to me"** (assistant knows you, speaks as an assistant) vs **"Be me"** (responds in first person, in the user's voice).

### 6. "Write like me" studio
- Templates: Email, Text message, Social post, Reply to an email (paste the incoming email).
- User gives a short instruction ("tell my landlord the sink is broken, polite but firm").
- Output uses the style profile + relevant memories. Buttons: copy, regenerate, "more like me", "more formal", "shorter".
- User can rate outputs 👍/👎 and edit them; edited versions are saved as new style samples (this is part of the "evolving" loop).

### 7. Live growth dashboard ("Watch your AI evolve")
Updates in real time via Supabase Realtime:
- **AI Level / XP** that rises with data ingested and feedback given (gamified, e.g. Level 1 "Newborn" → Level 10 "Twin").
- Stats: memories stored, facts learned, emails learned, words read, writing samples, conversations.
- **Writing-style match score** (heuristic: compute from amount/diversity of style samples + 👍 rate; label it as an estimate).
- **Knowledge graph** visualization of extracted facts (people, places, topics as nodes) using `react-force-graph` or similar — new nodes animate in as ingestion runs.
- **Timeline** of what it learned and when ("Learned about your trip to Miami — 2 min ago").
- **Style profile card** showing the current profile in plain language ("You write short sentences, sign off with 'Best,' and use '!!' a lot").
- Knowledge coverage by category (radar or bar chart).

### 8. Memory manager & privacy
- Browse/search everything the AI knows; view, edit, or delete individual facts, chunks, or whole uploads (deletes cascade to embeddings).
- "Forget this" button on any fact.
- **Export my data** (zip of JSON + original files).
- **Delete my AI and all data** — permanent, with typed confirmation.
- Privacy page explaining what's stored and that data is sent to the AI provider for processing.

---

## Security requirements (non-negotiable)

- **Row Level Security** on every table: users can only ever read/write their own rows. Write RLS policies and test them.
- Private storage bucket; signed URLs only.
- Never expose the service-role key or Anthropic key to the client — all AI calls go through server routes.
- Rate limiting on chat and upload endpoints.
- Validate and size-limit uploads; sanitize parsed content.
- Basic prompt-injection hardening: treat uploaded content as data, not instructions (state this in the system prompt and wrap retrieved memories in clearly delimited tags).
- No analytics/trackers on user content.

---

## Database (suggested — refine as needed)

`profiles`, `ais` (id, user_id, name, base, avatar, level, xp, consent_at), `uploads` (file meta, category, use_for_knowledge, use_for_style, status), `ingestion_jobs`, `memory_chunks` (content, embedding vector, metadata, source_upload_id), `facts` (subject, predicate, object, category, confidence, source), `style_profiles` (ai_id, profile_json, sample_count, updated_at), `conversations`, `messages`, `feedback`, `growth_events` (for the timeline). Put everything in SQL migration files under `supabase/migrations/`.

---

## UI / design

- Clean, modern, slightly futuristic but friendly. Dark mode default with light mode toggle.
- Pages: Landing (marketing: "Build an AI that knows you"), Auth, Onboarding, Dashboard (growth), Chat, Write Like Me, Feed (uploads), Memory Manager, Settings/Privacy.
- Mobile responsive.
- Satisfying micro-animations when the AI levels up or learns something (Framer Motion).

---

## Build phases

1. **Scaffold**: Next.js + TS + Tailwind + shadcn, Supabase client, env setup, folder structure, README.
2. **Auth + onboarding + base selection + DB migrations with RLS.**
3. **Upload + ingestion pipeline** (start with .txt/.md/memory journal, then add pdf/docx/eml/mbox/chat exports).
4. **Chat with RAG + streaming + sources panel + Talk to me / Be me modes.**
5. **Style profile + Write Like Me studio + feedback loop.**
6. **Live growth dashboard** (Realtime, level/XP, knowledge graph, timeline).
7. **Memory manager, export, delete-everything, privacy page.**
8. **Polish**: landing page, loading/empty/error states, mobile, rate limiting.
9. **Tests** (unit tests for chunking/parsing/prompt building; an RLS test proving user A can't read user B's data) and **deployment guide** for Vercel + Supabase in the README.

After each phase: run the app, fix errors, run lint/typecheck, commit, and tell me what to test.

---

## README must include

- What the app is, screenshots placeholder
- Local setup step by step (Supabase project, enabling pgvector, running migrations, env vars, API keys needed and where to get them)
- Architecture diagram (Mermaid) of the ingestion and chat flows
- Cost notes (API usage per upload/chat, rough estimates)
- Deployment steps

Start by confirming the plan back to me in a short summary, then begin Phase 1.
