-- Hardening after the bug sweep.

-- 1. An upload can only point at a file in its owner's storage folder.
--    (The ingestion worker downloads storage_path with the service role, so this must hold in the database.)
alter table public.uploads add constraint uploads_storage_path_own_folder
  check (storage_path is null or (split_part(storage_path, '/', 1) = user_id::text and storage_path not like '%..%'));

-- 2. Server-owned tables: users read (and delete) their rows, but only the server writes them.
revoke update on public.uploads, public.ingestion_jobs, public.memory_chunks, public.style_profiles,
  public.growth_events, public.messages, public.feedback from authenticated;
revoke insert on public.memory_chunks, public.style_profiles, public.growth_events from authenticated;
grant insert (ai_id, type, title, detail) on public.growth_events to authenticated; -- onboarding "born" event; no xp_delta

-- Only the editable columns stay updatable.
revoke update on public.facts, public.conversations from authenticated;
grant update (subject, predicate, object, category, embedding) on public.facts to authenticated;
grant update (mode, title) on public.conversations to authenticated;

-- 3. Atomic XP award (concurrent jobs used to overwrite each other's XP).
create or replace function public.award_xp(target_ai uuid, target_user uuid, delta int, levels int[])
returns table (old_level int, new_level int, new_xp int)
language plpgsql security definer set search_path = '' as $$
declare
  prev int;
  total int;
  lvl int := 1;
  i int;
begin
  select a.level into prev from public.ais a where a.id = target_ai and a.user_id = target_user for update;
  if not found then return; end if;
  update public.ais a set xp = a.xp + greatest(delta, 0) where a.id = target_ai returning a.xp into total;
  for i in 1 .. coalesce(array_length(levels, 1), 0) loop
    if total >= levels[i] then lvl := i; end if;
  end loop;
  update public.ais a set level = lvl where a.id = target_ai;
  return query select prev, lvl, total;
end $$;
revoke execute on function public.award_xp from public, anon, authenticated;
grant execute on function public.award_xp to service_role;
