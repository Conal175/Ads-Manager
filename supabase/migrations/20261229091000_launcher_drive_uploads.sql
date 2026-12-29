create table public.launcher_drive_uploads (
 account_id text not null check(account_id ~ '^[0-9]{1,30}$'),
 file_id text not null,
 drive_version text not null,
 actor_id uuid not null,
 state text not null check(state in ('sending','processing','ready','unknown','rejected')),
 video_id text check(video_id ~ '^[0-9]{1,30}$'),
 updated_at timestamptz not null default now(),
 primary key(account_id,file_id,drive_version)
);
alter table public.launcher_drive_uploads enable row level security;
revoke all on public.launcher_drive_uploads from public,anon,authenticated;
