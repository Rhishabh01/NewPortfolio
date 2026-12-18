create table if not exists public.page_visits (
  id bigint generated always as identity primary key,
  country text,
  ip_hash text not null,
  visited_at timestamptz not null default now()
);
create index if not exists page_visits_time_idx on public.page_visits(visited_at desc);
alter table public.page_visits enable row level security;
grant usage on schema public to authenticated, service_role;
revoke all on public.page_visits from anon, authenticated, service_role;
grant select on public.page_visits to authenticated;
grant select, insert on public.page_visits to service_role;
-- The Edge Function inserts rows without supplying the identity column.
grant usage, select on sequence public.page_visits_id_seq to service_role;
drop policy if exists "owner reads visits" on public.page_visits;
create policy "owner reads visits" on public.page_visits
  for select to authenticated using (public.is_portfolio_owner());
