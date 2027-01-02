create table public.ops_records (
 kind text not null, scope text not null, ref text not null,
 data jsonb not null, updated_at timestamptz not null default now(),
 primary key(kind,scope,ref)
);
alter table public.ops_records enable row level security;
revoke all on public.ops_records from public,anon,authenticated;
create index ops_recent on public.ops_records(kind,updated_at desc);
