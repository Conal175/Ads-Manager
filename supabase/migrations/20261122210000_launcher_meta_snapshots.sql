-- Read-only, last complete snapshots. Server routes enforce current app roles and account grants.
create table if not exists public.launcher_meta_snapshots (
 kind text not null check (kind in ('accounts','pages','campaigns','posts')),
 scope_id text not null,
 data jsonb not null check (jsonb_typeof(data) = 'array'),
 refreshed_at timestamptz not null default now(),
 refresh_started_at timestamptz not null,
 primary key (kind, scope_id),
 check ((kind in ('accounts','pages') and scope_id = '') or (kind in ('campaigns','posts') and scope_id ~ '^[0-9]{1,30}$'))
);
alter table public.launcher_meta_snapshots enable row level security;
revoke all on public.launcher_meta_snapshots from public, anon, authenticated;
