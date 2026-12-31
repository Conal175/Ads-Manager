create table public.launcher_placement_tests (
 run_id uuid not null, test_no integer not null check(test_no between 1 and 14),
 actor_id uuid not null, request_id uuid not null, campaign_id text not null,
 api_version text not null, configuration jsonb not null, result jsonb,
 created_at timestamptz not null default now(), primary key(run_id,test_no)
);
alter table public.launcher_placement_tests enable row level security;
revoke all on public.launcher_placement_tests from public,anon,authenticated;
