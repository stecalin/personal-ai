-- Pinned chats in the chat sidebar.
alter table public.conversations add column pinned_at timestamptz;
create index on public.conversations (ai_id, pinned_at desc nulls last, updated_at desc);
grant update (pinned_at) on public.conversations to authenticated;
