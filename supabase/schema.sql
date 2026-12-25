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

-- Device Web Push subscriptions (per-user, strict RLS)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  device_label text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

revoke all on table public.push_subscriptions from anon, public;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

create policy "Users can read their own push subscriptions"
  on public.push_subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own push subscriptions"
  on public.push_subscriptions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own push subscriptions"
  on public.push_subscriptions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own push subscriptions"
  on public.push_subscriptions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Server-only deduplication log so task reminders are not repeated per due cycle
create table if not exists public.push_dispatch_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id text not null,
  stage text not null,
  due_at text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, task_id, stage, due_at)
);

alter table public.push_dispatch_log enable row level security;
revoke all on table public.push_dispatch_log from anon, authenticated, public;
