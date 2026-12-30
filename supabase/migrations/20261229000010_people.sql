-- People cards: everyone your AI has met in your chats, emails and journals (built for free during ingestion).
create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ai_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 80),
  name_key text generated always as (lower(trim(name))) stored,
  relation text check (relation is null or length(relation) <= 40),
  note text check (note is null or length(note) <= 1000),
  aliases text[] not null default '{}',
  mentions int not null default 0,
  first_seen timestamptz,
  last_seen timestamptz,
  platforms text[] not null default '{}',
  categories text[] not null default '{}',
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ai_id, name_key),
  foreign key (ai_id, user_id) references public.ais (id, user_id) on delete cascade
);
create index on public.people (ai_id, hidden, mentions desc);
create trigger people_updated_at before update on public.people for each row execute function public.set_updated_at();

alter table public.people enable row level security;
create policy "own rows" on public.people for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete on public.people to authenticated;
grant insert (ai_id, name, relation, note, aliases) on public.people to authenticated; -- "Add person"
grant update (name, relation, note, aliases, hidden) on public.people to authenticated;
grant all on public.people to service_role;

-- Merges sightings from one upload: [{name, mentions, first_seen, last_seen, platform, category}].
-- A name that matches someone's alias counts toward that person.
create or replace function public.record_people(target_ai uuid, target_user uuid, hits jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  h jsonb;
  k text;
  pid uuid;
begin
  for h in select * from jsonb_array_elements(hits) loop
    k := lower(trim(h->>'name'));
    if k is null or k = '' then continue; end if;
    select p.id into pid from public.people p
      where p.ai_id = target_ai and p.user_id = target_user
        and (p.name_key = k or exists (select 1 from unnest(p.aliases) a where lower(trim(a)) = k))
      order by (p.name_key = k) desc limit 1;
    if pid is null then
      insert into public.people (user_id, ai_id, name, mentions, first_seen, last_seen, platforms, categories)
      values (target_user, target_ai, left(trim(h->>'name'), 80), coalesce((h->>'mentions')::int, 1),
        (h->>'first_seen')::timestamptz, (h->>'last_seen')::timestamptz,
        array_remove(array[h->>'platform'], null), array_remove(array[h->>'category'], null))
      on conflict (ai_id, name_key) do nothing;
    else
      update public.people p set
        mentions = p.mentions + coalesce((h->>'mentions')::int, 1),
        first_seen = least(p.first_seen, (h->>'first_seen')::timestamptz),
        last_seen = greatest(p.last_seen, (h->>'last_seen')::timestamptz),
        platforms = (select array_agg(distinct x) from unnest(p.platforms || array_remove(array[h->>'platform'], null)) x),
        categories = (select array_agg(distinct x) from unnest(p.categories || array_remove(array[h->>'category'], null)) x)
      where p.id = pid;
    end if;
    pid := null;
  end loop;
end $$;
revoke execute on function public.record_people from public, anon, authenticated;
grant execute on function public.record_people to service_role;

alter publication supabase_realtime add table public.people;
