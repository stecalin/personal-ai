-- Users could reset their own limits by deleting rate_limits rows. Now only the function touches the table.
revoke select, insert, update, delete on public.rate_limits from authenticated;

create or replace function public.check_rate_limit(bucket_name text, max_hits int, window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  hits int;
begin
  if uid is null then return false; end if;
  -- Serialize concurrent checks for the same user + bucket so parallel requests can't all slip through.
  perform pg_advisory_xact_lock(hashtext(uid::text || ':' || bucket_name));
  delete from public.rate_limits where user_id = uid and created_at < now() - interval '1 day';
  select count(*) into hits from public.rate_limits
    where user_id = uid and bucket = bucket_name and created_at > now() - make_interval(secs => window_seconds);
  if hits >= max_hits then return false; end if;
  insert into public.rate_limits (user_id, bucket) values (uid, bucket_name);
  return true;
end $$;
revoke execute on function public.check_rate_limit from public, anon;
grant execute on function public.check_rate_limit to authenticated;
