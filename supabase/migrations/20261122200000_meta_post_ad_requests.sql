-- Server-only, single-use review and durable per-step journal for future Meta ad creation.
-- Never automatically retry a sending or uncertain step.
create table if not exists public.meta_post_ad_requests (
 id uuid primary key,
 actor_id uuid not null references auth.users(id) on delete restrict,
 account_id text not null check (account_id ~ '^[0-9]{1,30}$'),
 plan jsonb not null check (jsonb_typeof(plan)='object'),
 status text not null default 'review' check (status in ('review','sending','completed','rejected','needs_attention')),
 stage text check (stage in ('campaign','adset','creative','ad')),
 campaign_id text check (campaign_id is null or campaign_id ~ '^[0-9]{1,30}$'),
 adset_id text check (adset_id is null or adset_id ~ '^[0-9]{1,30}$'),
 creative_id text check (creative_id is null or creative_id ~ '^[0-9]{1,30}$'),
 ad_id text check (ad_id is null or ad_id ~ '^[0-9]{1,30}$'),
 error_code integer,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 updated_at timestamptz not null default now()
);
-- A partial/uncertain request blocks all new sends for this account until investigated.
create unique index if not exists meta_post_ad_one_inflight on public.meta_post_ad_requests(account_id) where status in ('sending','needs_attention');
create index if not exists meta_post_ad_actor_history on public.meta_post_ad_requests(actor_id,created_at desc);
alter table public.meta_post_ad_requests enable row level security;
revoke all on public.meta_post_ad_requests from public, anon, authenticated;
