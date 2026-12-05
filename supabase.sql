-- Run once in Supabase SQL Editor. Never expose a service_role key.
create table if not exists public.flexi_sync (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.flexi_sync enable row level security;
revoke all on public.flexi_sync from anon;
grant select, insert, update on public.flexi_sync to authenticated;
create policy "Flexi read own" on public.flexi_sync for select to authenticated using ((select auth.uid()) = user_id);
create policy "Flexi insert own" on public.flexi_sync for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Flexi update own" on public.flexi_sync for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
