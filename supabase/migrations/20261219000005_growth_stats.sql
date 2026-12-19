-- One round-trip for every dashboard number. security invoker → RLS still applies.
create or replace function public.growth_stats(target_ai uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'memories',      (select count(*) from public.memory_chunks where ai_id = target_ai and for_knowledge),
    'facts',         (select count(*) from public.facts where ai_id = target_ai),
    'emails',        (select count(*) from public.memory_chunks where ai_id = target_ai and for_knowledge and metadata->>'type' = 'email'),
    'words',         (select coalesce(sum((stats->>'words')::bigint), 0) from public.uploads where ai_id = target_ai and status = 'done'),
    'uploads',       (select count(*) from public.uploads where ai_id = target_ai and status = 'done'),
    'style_samples', (select count(*) from public.memory_chunks where ai_id = target_ai and is_style_sample),
    'style_sources', (select count(distinct upload_id) from public.memory_chunks where ai_id = target_ai and is_style_sample),
    'conversations', (select count(*) from public.conversations where ai_id = target_ai),
    'thumbs_up',     (select count(*) from public.feedback where ai_id = target_ai and rating = 1),
    'thumbs_down',   (select count(*) from public.feedback where ai_id = target_ai and rating = -1),
    'coverage', coalesce((
      select jsonb_object_agg(cat, n) from (
        select cat, count(*) as n from (
          select coalesce(metadata->>'category', 'other') as cat from public.memory_chunks where ai_id = target_ai and for_knowledge
          union all
          select category from public.facts where ai_id = target_ai
        ) x group by cat
      ) y
    ), '{}'::jsonb)
  );
$$;
revoke execute on function public.growth_stats from public, anon;
grant execute on function public.growth_stats to authenticated, service_role;
