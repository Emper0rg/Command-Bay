-- COMMAND Bay: Multi-user private workspace table with strict RLS
-- Run in your Supabase project SQL editor or via migration

create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_workspaces enable row level security;

revoke all on table public.user_workspaces from anon, public;
grant select, insert, update, delete on table public.user_workspaces to authenticated;

create policy "Users can read their own workspace"
  on public.user_workspaces
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own workspace"
  on public.user_workspaces
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own workspace"
  on public.user_workspaces
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own workspace"
  on public.user_workspaces
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Enable Realtime so Laptop, iPad, and Phone catch up live
alter publication supabase_realtime add table public.user_workspaces;
