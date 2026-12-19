-- Per-AI appearance: background + accent ("color").
alter table public.ais add column theme_bg text not null default 'cream'
  check (theme_bg in ('cream', 'paper', 'sand', 'sage', 'mist', 'blush', 'ink'));
update public.ais set color = 'ink' where color not in ('ink', 'clay', 'sage', 'ocean', 'plum', 'gold');
alter table public.ais alter column color set default 'ink';
alter table public.ais add constraint ais_color_check check (color in ('ink', 'clay', 'sage', 'ocean', 'plum', 'gold'));
grant update (theme_bg) on public.ais to authenticated;
