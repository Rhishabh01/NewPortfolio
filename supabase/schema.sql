-- Run in Supabase SQL Editor after creating your project.
create extension if not exists pgcrypto;
create table if not exists public.owner_accounts (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create or replace function public.is_portfolio_owner() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.owner_accounts where user_id=auth.uid()); $$;
create table if not exists public.projects (id uuid primary key default gen_random_uuid(), title text not null, short_description text not null default '', description text not null default '', image_url text, tools text[] not null default '{}', github_url text, demo_url text, status text not null default 'In progress' check(status in ('Published','Reworking','In progress','Work in progress','Completed')), category text not null default 'software', is_featured boolean not null default false, is_public boolean not null default true, display_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.certificates (id uuid primary key default gen_random_uuid(), title text not null, issuer text, issue_date date, image_url text not null, is_public boolean not null default true, display_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.messages (id uuid primary key default gen_random_uuid(), sender_name text not null, sender_email text not null, message text not null, is_read boolean not null default false, created_at timestamptz not null default now());
create table if not exists public.contact_rate_limits (ip_hash text primary key, window_started_at timestamptz not null default now(), message_count integer not null default 0);
create table if not exists public.page_visits (id bigint generated always as identity primary key, country text, ip_hash text not null, visited_at timestamptz not null default now());
create index if not exists projects_public_order_idx on public.projects(is_public,display_order);
create index if not exists certificates_public_order_idx on public.certificates(is_public,display_order);
create index if not exists messages_created_idx on public.messages(created_at desc);
create index if not exists page_visits_time_idx on public.page_visits(visited_at desc);
alter table public.owner_accounts enable row level security; alter table public.projects enable row level security; alter table public.certificates enable row level security; alter table public.messages enable row level security; alter table public.contact_rate_limits enable row level security;
alter table public.page_visits enable row level security;
grant usage on schema public to authenticated, service_role;
revoke all on public.page_visits from anon, authenticated, service_role;
grant select on public.page_visits to authenticated;
grant select, insert on public.page_visits to service_role;
grant usage, select on sequence public.page_visits_id_seq to service_role;
create policy "owner account self read" on public.owner_accounts for select to authenticated using(user_id=auth.uid());
create policy "public reads visible projects" on public.projects for select to anon,authenticated using(is_public=true);
create policy "owner manages projects" on public.projects for all to authenticated using(public.is_portfolio_owner()) with check(public.is_portfolio_owner());
create policy "public reads visible certificates" on public.certificates for select to anon,authenticated using(is_public=true);
create policy "owner manages certificates" on public.certificates for all to authenticated using(public.is_portfolio_owner()) with check(public.is_portfolio_owner());
create policy "owner reads messages" on public.messages for select to authenticated using(public.is_portfolio_owner());
create policy "owner updates messages" on public.messages for update to authenticated using(public.is_portfolio_owner()) with check(public.is_portfolio_owner());
create policy "owner deletes messages" on public.messages for delete to authenticated using(public.is_portfolio_owner());
drop policy if exists "owner reads visits" on public.page_visits;
create policy "owner reads visits" on public.page_visits for select to authenticated using(public.is_portfolio_owner());
-- Public clients cannot insert messages directly. The submit-contact Edge Function
-- validates and rate-limits requests, then inserts using its server-side service role.
