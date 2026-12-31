create table public.privacy_requests(id uuid primary key,email text not null,details text not null,created_at timestamptz not null default now());
alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from public,anon,authenticated;
create index privacy_requests_created_at on public.privacy_requests(created_at);