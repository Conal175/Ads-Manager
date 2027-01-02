alter table public.meta_post_ad_requests
 add column if not exists meta_error jsonb,
 add column if not exists last_validation jsonb;
