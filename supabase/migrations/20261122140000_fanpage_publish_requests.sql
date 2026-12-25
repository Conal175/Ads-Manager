-- Durable publication requests. No worker is installed and this table does not publish.
create table if not exists public.fanpage_publish_requests (
 id uuid primary key,
 actor_id uuid not null references auth.users(id) on delete cascade,
 page_id text not null check (page_id ~ '^[0-9]{1,30}$'),
 message text not null check (length(btrim(message)) > 0 and length(message) <= 20000),
 scheduled_at timestamptz,
 media_name text,
 media_type text check (media_type in ('image/jpeg','image/png','video/mp4')),
 media_bytes bytea check (octet_length(media_bytes) <= 3000000),
 status text not null default 'review' check (status in ('review','sending','accepted','rejected','unknown')),
 meta_post_id text,
 error_code integer,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 updated_at timestamptz not null default now()
);
create index if not exists fanpage_publish_requests_owner_page on public.fanpage_publish_requests(actor_id,page_id,created_at desc);
alter table public.fanpage_publish_requests enable row level security;
revoke all on public.fanpage_publish_requests from public, anon, authenticated;
