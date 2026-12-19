-- Phase 3: ingestion support.
alter table public.uploads
  add column raw_text text,                                   -- journal entries (no file in storage)
  add column author_aliases text[] not null default '{}';     -- names/emails that identify the user in chats/emails

-- Style-only uploads produce chunks that must not be used as knowledge.
alter table public.memory_chunks add column for_knowledge boolean not null default true;
-- Deterministic chunk indices make ingestion resumable after a timeout.
alter table public.memory_chunks add constraint memory_chunks_upload_chunk_key unique (upload_id, chunk_index);

-- Dedupe facts per AI.
alter table public.facts add column fact_key text generated always as (lower(subject) || '|' || lower(predicate) || '|' || lower(object)) stored;
alter table public.facts add constraint facts_ai_fact_key unique (ai_id, fact_key);

create or replace function public.match_memory_chunks(query_embedding extensions.vector(1024), target_ai uuid, match_count int default 8)
returns table (id uuid, upload_id uuid, content text, metadata jsonb, similarity float)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.upload_id, c.content, c.metadata, 1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.memory_chunks c
  where c.ai_id = target_ai and c.embedding is not null and c.for_knowledge
  order by c.embedding operator(extensions.<=>) query_embedding
  limit match_count;
$$;
