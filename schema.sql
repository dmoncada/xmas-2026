-- This migration is already applied to the connected Advent project.
-- When setting up a different project, replace both UUIDs with its admin user ID.

create table public.advent_progress (
  day smallint primary key check (day between 1 and 24),
  completed boolean not null default false
);

insert into public.advent_progress (day)
select generate_series(1, 24);

alter table public.advent_progress enable row level security;

revoke all on public.advent_progress from anon, authenticated;
grant select on public.advent_progress to anon, authenticated;
grant update (completed) on public.advent_progress to authenticated;

create policy "Everyone can view progress"
on public.advent_progress for select
to anon, authenticated
using (true);

create policy "The shared admin can update progress"
on public.advent_progress for update
to authenticated
using (auth.uid() = 'e5aaf3a5-c9cf-492b-8f86-e11da3b49ac8'::uuid)
with check (auth.uid() = 'e5aaf3a5-c9cf-492b-8f86-e11da3b49ac8'::uuid);

alter publication supabase_realtime add table public.advent_progress;
