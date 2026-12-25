-- Additional feed-only options are stored with the reviewed request, not supplied at confirmation.
alter table public.fanpage_publish_requests add column if not exists feed_options jsonb;
alter table public.fanpage_publish_requests add constraint fanpage_feed_options_object check (feed_options is null or jsonb_typeof(feed_options) = 'object');
