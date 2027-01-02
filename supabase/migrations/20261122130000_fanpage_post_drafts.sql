-- Private text drafts; publishing is intentionally not implemented here.
create table if not exists public.fanpage_post_drafts (
 id bigint generated always as identity primary key,
 actor_id uuid not null references auth.users(id) on delete cascade,
 page_id text not null check (page_id ~ '^[0-9]{1,30}$'),
 message text not null check (length(btrim(message)) > 0 and length(message) <= 20000),
 created_at timestamptz not null default now()
);
create index if not exists fanpage_post_drafts_owner_page on public.fanpage_post_drafts(actor_id,page_id,created_at desc,id desc);
alter table public.fanpage_post_drafts enable row level security;
revoke all on public.fanpage_post_drafts from public, anon, authenticated;
revoke all on sequence public.fanpage_post_drafts_id_seq from public, anon, authenticated;
