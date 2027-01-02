-- Rules are product-specific; older global and account rules remain untouched.
create table if not exists public.meta_evaluation_product_rules (
 product text not null check (product = upper(trim(product)) and length(product) between 1 and 100),
 objective text not null check (objective in ('MESS','PURCHASES','CONVERSION','TRAFFIC')),
 target numeric not null check (target > 0 and target <= 1000000000000),
 min_spend numeric check (min_spend between 0 and 1000000000000),
 min_results numeric check (min_results between 0 and 1000000000000),
 warning_margin_pct numeric check (warning_margin_pct between 0 and 100),
 updated_at timestamptz not null default now(),
 primary key (product,objective)
);
alter table public.meta_evaluation_product_rules enable row level security;
revoke all on public.meta_evaluation_product_rules from public, anon, authenticated;
