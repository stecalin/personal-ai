-- Unlockable cats, accents and backgrounds. Keep in sync with src/lib/avatars.ts.
alter table public.ais drop constraint if exists ais_theme_bg_check;
alter table public.ais add constraint ais_theme_bg_check check (theme_bg in
  ('cream', 'paper', 'sand', 'sage', 'mist', 'blush', 'ink', 'butter', 'peach', 'lilac', 'sky', 'sakura', 'starry'));
alter table public.ais drop constraint if exists ais_color_check;
alter table public.ais add constraint ais_color_check check (color in
  ('ink', 'clay', 'sage', 'ocean', 'plum', 'gold', 'berry', 'matcha', 'tangerine', 'lilac'));

create or replace function public.unlock_level(kind text, item text) returns int
language sql immutable set search_path = '' as $$
  select case kind
    when 'avatar' then case item
      when 'cat:toast' then 2 when 'cat:berry' then 3 when 'cat:frog' then 4 when 'cat:bee' then 5 when 'cat:shroom' then 6
      when 'cat:chef' then 7 when 'cat:bunny' then 8 when 'cat:wizard' then 9 when 'cat:crown' then 10 else 1 end
    when 'color' then case item when 'berry' then 2 when 'matcha' then 4 when 'tangerine' then 6 when 'lilac' then 8 else 1 end
    when 'bg' then case item when 'butter' then 2 when 'peach' then 3 when 'lilac' then 5 when 'sky' then 6 when 'sakura' then 7 when 'starry' then 9 else 1 end
    else 1 end
$$;

-- Locked looks can't be set straight through the API either.
create or replace function public.enforce_unlocks() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.unlock_level('avatar', new.avatar) > new.level
     or public.unlock_level('color', new.color) > new.level
     or public.unlock_level('bg', new.theme_bg) > new.level then
    raise exception 'That look unlocks at a higher level' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger ais_enforce_unlocks before insert or update of avatar, color, theme_bg on public.ais
  for each row execute function public.enforce_unlocks();

-- Bug fix: users could create their AI with any level/xp. Only these columns are user-settable on insert.
revoke insert on public.ais from authenticated;
grant insert (user_id, name, base, avatar, color, theme_bg, consent_at) on public.ais to authenticated;
