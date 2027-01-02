-- Store the exact image bytes reviewed by the administrator; no Meta API call is made by this migration.
create table if not exists public.fanpage_multi_photo_reviews (
 id uuid primary key,
 actor_id uuid not null references auth.users(id) on delete cascade,
 page_id text not null check (page_id ~ '^[0-9]{1,30}$'),
 message text not null check (length(btrim(message))>0 and length(message)<=20000),
 scheduled_at timestamptz,
 photo_count integer not null check (photo_count between 2 and 4),
 status text not null default 'review' check (status in ('review','sending','accepted','rejected','unknown')),
 meta_post_id text,
 error_code integer,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 updated_at timestamptz not null default now()
);
create table if not exists public.fanpage_multi_photo_items (
 review_id uuid not null references public.fanpage_multi_photo_reviews(id) on delete cascade,
 position smallint not null check(position between 0 and 3),
 name text not null check(length(name) between 1 and 200),
 mime_type text not null check(mime_type in ('image/jpeg','image/png')),
 bytes bytea check(octet_length(bytes) between 1 and 3000000),
 primary key(review_id,position)
);
create index if not exists fanpage_multi_photo_owner on public.fanpage_multi_photo_reviews(actor_id,created_at desc);
alter table public.fanpage_multi_photo_reviews enable row level security;
alter table public.fanpage_multi_photo_items enable row level security;
revoke all on public.fanpage_multi_photo_reviews,public.fanpage_multi_photo_items from public,anon,authenticated;
