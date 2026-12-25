-- A reviewed Drive selection is metadata only; no access token or video bytes are stored.
alter table public.fanpage_publish_requests
 add column if not exists drive_video jsonb;
alter table public.fanpage_publish_requests
 add constraint fanpage_drive_video_exclusive check (
   drive_video is null or (media_bytes is null and media_type is not distinct from 'video/mp4' and media_name is not null)
 );
