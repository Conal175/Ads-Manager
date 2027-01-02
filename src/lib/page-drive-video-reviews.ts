/** Durable review of a single Drive version. These functions do not dispatch to Meta. */
import type {VideoSnapshot} from './page-video-upload';

type Queryable={query:(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};
export type ReviewedDriveVideo={rootId:string;productId:string;folderId:string;video:VideoSnapshot};
const driveId=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(value);
export function validateReviewedDriveVideo(value:unknown):value is ReviewedDriveVideo{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const item=value as Record<string,unknown>,v=item.video;
 if(!driveId(item.rootId)||!driveId(item.productId)||!driveId(item.folderId)||!v||typeof v!=='object'||Array.isArray(v))return false;
 const video=v as Record<string,unknown>;
 return driveId(video.id)&&typeof video.name==='string'&&video.name.length>0&&video.name.length<=1024&&!video.name.includes('\0')&&video.mimeType==='video/mp4'&&typeof video.size==='number'&&Number.isSafeInteger(video.size)&&video.size>0&&video.size<100_000_000&&typeof video.version==='string'&&/^\d{1,30}$/.test(video.version);
}
export async function createDriveVideoReview(db:Queryable,actorId:string,id:string,pageId:string,message:string,scheduledAt:string|null,selection:ReviewedDriveVideo){
 if(!validateReviewedDriveVideo(selection))throw Error('Invalid reviewed Drive video');
 const result=await db.query(`insert into public.fanpage_publish_requests(id,actor_id,page_id,message,scheduled_at,media_name,media_type,drive_video,expires_at)
 values($1,$2,$3,$4,$5,$6,'video/mp4',$7::jsonb,now()+interval '10 minutes') returning id::text,page_id,message,scheduled_at,media_name,media_type,status,expires_at`,[id,actorId,pageId,message,scheduledAt,selection.video.name,JSON.stringify(selection)]);
 return result.rows[0];
}
