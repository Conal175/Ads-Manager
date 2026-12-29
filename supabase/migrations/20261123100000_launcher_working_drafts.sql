-- Private working copy for each signed-in user. Application APIs enforce the role;
-- anonymous and browser clients cannot access this table directly.
create table if not exists public.launcher_working_drafts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 version integer not null default 1 check (version > 0),
 payload jsonb not null check (jsonb_typeof(payload) = 'object'),
 updated_at timestamptz not null default now()
);
alter table public.launcher_working_drafts enable row level security;
revoke all on public.launcher_working_drafts from public, anon, authenticated;
