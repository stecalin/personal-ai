-- Newer Supabase projects don't auto-grant table privileges to API roles.
-- Grants open the door; the RLS policies in the init migration decide which rows each user can touch.
-- anon gets nothing: every app table requires sign-in.

grant usage on schema public to authenticated, service_role;

grant select, insert, delete on public.profiles, public.ais to authenticated;
grant update (first_name) on public.profiles to authenticated;
grant update (name, base, avatar, color) on public.ais to authenticated; -- level/xp stay server-controlled

grant select, insert, update, delete on
  public.uploads, public.ingestion_jobs, public.memory_chunks, public.facts, public.style_profiles,
  public.conversations, public.messages, public.feedback, public.growth_events
to authenticated;

grant all on all tables in schema public to service_role;

revoke execute on function public.match_memory_chunks, public.match_facts from public, anon;
grant execute on function public.match_memory_chunks, public.match_facts to authenticated, service_role;
