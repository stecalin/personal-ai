-- Vector search recall: the HNSW index is shared by every user, so a plain scan returns the
-- nearest rows overall and then drops other users' rows, leaving few or none. Iterative scans
-- (pgvector 0.8) keep searching until enough of this AI's rows are found.
create or replace function public.match_memory_chunks(query_embedding extensions.vector(1024), target_ai uuid, match_count int default 8)
returns table (id uuid, upload_id uuid, content text, metadata jsonb, similarity float)
language plpgsql volatile security invoker set search_path = '' as $$
begin
  perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  perform set_config('hnsw.ef_search', '100', true);
  return query select * from (
    select c.id, c.upload_id, c.content, c.metadata, 1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
    from public.memory_chunks c
    where c.ai_id = target_ai and c.embedding is not null and c.for_knowledge
    order by c.embedding operator(extensions.<=>) query_embedding
    limit match_count
  ) r order by r.similarity desc;
end;
$$;

create or replace function public.match_facts(query_embedding extensions.vector(1024), target_ai uuid, match_count int default 10)
returns table (id uuid, subject text, predicate text, object text, category text, similarity float)
language plpgsql volatile security invoker set search_path = '' as $$
begin
  perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  perform set_config('hnsw.ef_search', '100', true);
  return query select * from (
    select f.id, f.subject, f.predicate, f.object, f.category, 1 - (f.embedding operator(extensions.<=>) query_embedding) as similarity
    from public.facts f
    where f.ai_id = target_ai and f.embedding is not null
    order by f.embedding operator(extensions.<=>) query_embedding
    limit match_count
  ) r order by r.similarity desc;
end;
$$;

-- Keyword search and "memories that mention X" use ilike '%…%': trigram indexes keep them fast.
create extension if not exists pg_trgm with schema extensions;
create index if not exists memory_chunks_content_trgm on public.memory_chunks using gin (content extensions.gin_trgm_ops);
create index if not exists people_name_trgm on public.people using gin (name extensions.gin_trgm_ops);
create index if not exists memory_chunks_ai_created on public.memory_chunks (ai_id, created_at desc);
