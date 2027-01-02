create table public.launcher_defaults(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 template_id uuid not null references public.launcher_user_templates(id) on delete cascade
);
create table public.launcher_numbers(
 campaign uuid primary key,
 owner_id uuid not null,
 serial_no bigint generated always as identity unique
);
alter table public.launcher_defaults enable row level security;
alter table public.launcher_numbers enable row level security;
revoke all on public.launcher_defaults,public.launcher_numbers from public,anon,authenticated;
select setval(pg_get_serial_sequence('public.launcher_numbers','serial_no'),
 greatest(29,max(substring(n from '_C([0-9]{1,9})$')::bigint)),true)
 from (select generated_campaign_name n from public.ad_drafts union all
 select campaign_name from public.ad_insights union all select campaign_name from public.meta_ad_change_log union all
 select plan->>'campaignName' from public.meta_post_ad_requests) prior;
