-- Achievements: badges earned once per AI. Only the server (service_role) grants them.
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ai_id uuid not null,
  key text not null check (key ~ '^[a-z0-9_]{2,40}$'),
  unlocked_at timestamptz not null default now(),
  unique (ai_id, key),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);
alter table public.achievements enable row level security;
create policy "own achievements" on public.achievements for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.achievements from anon, authenticated;
grant select on public.achievements to authenticated;
grant all on public.achievements to service_role;

-- Counts achievements need beyond growth_stats, in one round-trip.
create or replace function public.achievement_stats(target_ai uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with journal_days as (
    select distinct (created_at at time zone 'utc')::date as d from public.uploads
    where ai_id = target_ai and kind = 'journal' and status = 'done'
  ), runs as (
    select count(*) as n from (select d, d - (row_number() over (order by d))::int as grp from journal_days) x group by grp
  )
  select jsonb_build_object(
    'people',      (select count(*) from public.people where ai_id = target_ai and not hidden),
    'named',       (select count(*) from public.people where ai_id = target_ai and not hidden and (relation is not null or note is not null)),
    'platforms',   (select count(distinct p) from public.people, unnest(platforms) p where ai_id = target_ai),
    'journals',    (select count(*) from public.uploads where ai_id = target_ai and kind = 'journal' and status = 'done'),
    'best_streak', coalesce((select max(n) from runs), 0),
    'messages',    (select count(*) from public.messages m join public.conversations c on c.id = m.conversation_id
                    where c.ai_id = target_ai and m.role = 'user'),
    'pinned',      (select count(*) from public.conversations where ai_id = target_ai and pinned_at is not null),
    'studio',      (select count(*) from public.feedback where ai_id = target_ai and kind = 'studio'),
    'categories',  (select count(distinct coalesce(metadata->>'category', 'other')) from public.memory_chunks where ai_id = target_ai and for_knowledge)
  );
$$;
revoke execute on function public.achievement_stats from public, anon;
grant execute on function public.achievement_stats to authenticated, service_role;
