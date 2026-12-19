-- MyAI initial schema: tables, pgvector, Row Level Security, storage and realtime.
-- Every user-owned table carries user_id and an RLS policy restricting all access to the owner.
-- Composite foreign keys (x_id, user_id) stop a user from attaching rows to someone else's AI.

create extension if not exists vector with schema extensions;

-- Helpers ---------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- profiles --------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, first_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'first_name', split_part(new.raw_user_meta_data ->> 'full_name', ' ', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ais -------------------------------------------------------------------------
create table public.ais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade, -- one AI per user (MVP)
  name text not null check (char_length(name) between 1 and 40),
  base text not null default 'regular' check (base in ('regular', 'math', 'science', 'english')),
  avatar text not null default '🤖',
  color text not null default 'violet',
  level int not null default 1,
  xp int not null default 0,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create trigger ais_updated_at before update on public.ais for each row execute function public.set_updated_at();

-- uploads ---------------------------------------------------------------------
create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  kind text not null default 'file' check (kind in ('file', 'journal', 'studio_edit')),
  filename text not null,
  mime_type text,
  size_bytes bigint not null default 0,
  storage_path text,
  source_type text not null default 'document', -- document | email | chat | journal
  category text not null default 'other' check (category in ('family', 'work', 'school', 'hobbies', 'health', 'goals', 'other')),
  use_for_knowledge boolean not null default true,
  use_for_style boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'processing', 'done', 'error')),
  error text,
  stats jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);
create index on public.uploads (ai_id, created_at desc);

-- ingestion_jobs --------------------------------------------------------------
create table public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  upload_id uuid not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'error')),
  step text not null default 'queued',
  progress int not null default 0 check (progress between 0 and 100),
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (upload_id, user_id) references public.uploads (id, user_id) on delete cascade
);
create index on public.ingestion_jobs (status, created_at);
create trigger ingestion_jobs_updated_at before update on public.ingestion_jobs for each row execute function public.set_updated_at();

-- memory_chunks (pgvector) ----------------------------------------------------
-- 1024 dims: Voyage voyage-3.5 default; OpenAI text-embedding-3-small is requested at 1024 dims too.
create table public.memory_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  upload_id uuid,
  chunk_index int not null default 0,
  content text not null,
  embedding extensions.vector(1024),
  token_count int not null default 0,
  is_style_sample boolean not null default false,
  metadata jsonb not null default '{}', -- source, date, type, category, author…
  created_at timestamptz not null default now(),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade,
  foreign key (upload_id, user_id) references public.uploads (id, user_id) on delete cascade
);
create index on public.memory_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index on public.memory_chunks (ai_id);
create index on public.memory_chunks (upload_id);

-- facts -----------------------------------------------------------------------
create table public.facts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  upload_id uuid,
  subject text not null,
  predicate text not null,
  object text not null,
  subject_type text not null default 'topic' check (subject_type in ('person', 'place', 'topic', 'event', 'self', 'thing')),
  object_type text not null default 'topic' check (object_type in ('person', 'place', 'topic', 'event', 'self', 'thing')),
  category text not null default 'other',
  confidence real not null default 0.8 check (confidence between 0 and 1),
  fact_date text,
  source text,
  embedding extensions.vector(1024),
  created_at timestamptz not null default now(),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade,
  foreign key (upload_id, user_id) references public.uploads (id, user_id) on delete cascade
);
create index on public.facts using hnsw (embedding extensions.vector_cosine_ops);
create index on public.facts (ai_id, created_at desc);

-- style_profiles --------------------------------------------------------------
create table public.style_profiles (
  ai_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_json jsonb not null default '{}',
  summary text,
  sample_count int not null default 0,
  updated_at timestamptz not null default now(),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);

-- conversations & messages ----------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  title text not null default 'New chat',
  mode text not null default 'talk' check (mode in ('talk', 'be_me')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);
create index on public.conversations (ai_id, updated_at desc);
create trigger conversations_updated_at before update on public.conversations for each row execute function public.set_updated_at();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (conversation_id, user_id) references public.conversations (id, user_id) on delete cascade
);
create index on public.messages (conversation_id, created_at);

-- feedback --------------------------------------------------------------------
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  message_id uuid,
  kind text not null check (kind in ('chat', 'studio')),
  rating smallint check (rating in (-1, 1)),
  template text,
  instruction text,
  output text,
  edited_output text,
  created_at timestamptz not null default now(),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade,
  foreign key (message_id, user_id) references public.messages (id, user_id) on delete cascade
);

-- growth_events (timeline) ----------------------------------------------------
create table public.growth_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  type text not null, -- learned_fact | upload_done | level_up | style_updated | feedback …
  title text not null,
  detail jsonb not null default '{}',
  xp_delta int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);
create index on public.growth_events (ai_id, created_at desc);

-- Row Level Security ----------------------------------------------------------
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['ais', 'uploads', 'ingestion_jobs', 'memory_chunks', 'facts', 'style_profiles',
                           'conversations', 'messages', 'feedback', 'growth_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Level/XP are server-controlled: users may edit name/base/avatar/color but not level or xp.
revoke update on public.ais from authenticated;
grant update (name, base, avatar, color) on public.ais to authenticated;

-- Vector search (security invoker → RLS still applies) ------------------------
create or replace function public.match_memory_chunks(query_embedding extensions.vector(1024), target_ai uuid, match_count int default 8)
returns table (id uuid, upload_id uuid, content text, metadata jsonb, similarity float)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.upload_id, c.content, c.metadata, 1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.memory_chunks c
  where c.ai_id = target_ai and c.embedding is not null
  order by c.embedding operator(extensions.<=>) query_embedding
  limit match_count;
$$;

create or replace function public.match_facts(query_embedding extensions.vector(1024), target_ai uuid, match_count int default 10)
returns table (id uuid, subject text, predicate text, object text, category text, similarity float)
language sql stable security invoker set search_path = '' as $$
  select f.id, f.subject, f.predicate, f.object, f.category, 1 - (f.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.facts f
  where f.ai_id = target_ai and f.embedding is not null
  order by f.embedding operator(extensions.<=>) query_embedding
  limit match_count;
$$;

-- Storage: private bucket, files under <user_id>/… ---------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 52428800) -- 50 MB
on conflict (id) do nothing;

create policy "own files read" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime (respects RLS) -----------------------------------------------------
alter publication supabase_realtime add table public.ais, public.ingestion_jobs, public.uploads, public.facts, public.growth_events, public.style_profiles;
