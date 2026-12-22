-- Durable per-user rate limiting (works across serverless instances).
create table public.rate_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index on public.rate_limits (user_id, bucket, created_at desc);
alter table public.rate_limits enable row level security;
create policy "own rows" on public.rate_limits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, delete on public.rate_limits to authenticated;
grant all on public.rate_limits to service_role;

-- Returns true and records a hit if under the limit. security invoker → only the caller's rows.
create or replace function public.check_rate_limit(bucket_name text, max_hits int, window_seconds int)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare hits int;
begin
  if auth.uid() is null then return false; end if;
  delete from public.rate_limits where user_id = auth.uid() and created_at < now() - interval '1 day';
  select count(*) into hits from public.rate_limits
    where user_id = auth.uid() and bucket = bucket_name and created_at > now() - make_interval(secs => window_seconds);
  if hits >= max_hits then return false; end if;
  insert into public.rate_limits (bucket) values (bucket_name);
  return true;
end $$;
revoke execute on function public.check_rate_limit from public, anon;
grant execute on function public.check_rate_limit to authenticated;
