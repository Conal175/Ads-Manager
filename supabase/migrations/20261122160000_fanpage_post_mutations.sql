-- Mutation review is server-only. A claimed action is never automatically retried.
create table if not exists public.fanpage_post_mutation_reviews (
 id uuid primary key,
 actor_id uuid not null references auth.users(id) on delete cascade,
 page_id text not null check (page_id ~ '^[0-9]{1,30}$'),
 post_id text not null check (post_id ~ '^[0-9]{1,30}_[0-9]{1,30}$'),
 action text not null check (action in ('edit','delete')),
 old_message text not null,
 new_message text,
 status text not null default 'review' check (status in ('review','sending','accepted','rejected','unknown')),
 error_code integer,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 updated_at timestamptz not null default now(),
 check ((action='edit' and new_message is not null) or (action='delete' and new_message is null))
);
create index if not exists fanpage_post_mutation_owner on public.fanpage_post_mutation_reviews(actor_id,created_at desc);
-- Prevent concurrent or uncertain mutations of the same Meta post, including across administrators.
create unique index if not exists fanpage_post_mutation_one_inflight on public.fanpage_post_mutation_reviews(page_id,post_id) where status in ('sending','unknown');
alter table public.fanpage_post_mutation_reviews enable row level security;
revoke all on public.fanpage_post_mutation_reviews from public, anon, authenticated;
