-- Allow manually selected Top Defender winners in event awards.
alter table public.event_awards
  drop constraint if exists event_awards_category_check;

alter table public.event_awards
  add constraint event_awards_category_check
  check (category in ('champion', 'top_scorer', 'top_assist', 'top_goalkeeper', 'top_defender'));
