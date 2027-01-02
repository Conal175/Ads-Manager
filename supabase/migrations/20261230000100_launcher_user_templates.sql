create table public.launcher_user_templates (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 100),
 config jsonb not null check(jsonb_typeof(config)='object'),
 updated_at timestamptz not null default now(),
 unique(owner_id,name)
);
alter table public.launcher_user_templates enable row level security;
revoke all on public.launcher_user_templates from public,anon,authenticated;
