/** Durable request state for at-most-once dispatch. Dispatch requires an explicit reviewed confirmation. */
import type {PageFeedOptions} from './page-feed-options';
import type {PreparedMedia} from './page-post-media';
type Queryable={query:(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};
export async function createPostReview(db:Queryable,actorId:string,id:string,pageId:string,message:string,scheduledAt:string|null,media?:PreparedMedia,options?:PageFeedOptions){
 await db.query("update public.fanpage_publish_requests set media_bytes=null where actor_id=$1 and status='review' and expires_at<now() and media_bytes is not null",[actorId]);
 const result=await db.query(`insert into public.fanpage_publish_requests(id,actor_id,page_id,message,scheduled_at,media_name,media_type,media_bytes,feed_options,expires_at)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,now()+interval '10 minutes') returning id::text,page_id,message,scheduled_at,media_name,media_type,feed_options,status,expires_at`,[id,actorId,pageId,message,scheduledAt,media?.name??null,media?.mimeType??null,media?Buffer.from(media.bytes):null,options?JSON.stringify(options):null]);
 return result.rows[0];
}
/** Exactly one concurrent confirmation can claim an unexpired review for this actor. */
export async function claimPostReview(db:Queryable,actorId:string,id:string){
 const result=await db.query(`update public.fanpage_publish_requests set status='sending',updated_at=now()
 where id=$1 and actor_id=$2 and status='review' and expires_at>now()
 returning id::text,page_id,message,scheduled_at,media_name,media_type,media_bytes,drive_video,feed_options`,[id,actorId]);
 return result.rows[0]??null;
}
export async function finishPostRequest(db:Queryable,actorId:string,id:string,result:{status:'accepted';id:string}|{status:'rejected';code?:number}|{status:'unknown'}){
 const metaId=result.status==='accepted'?result.id:null;
 const code=result.status==='rejected'?(result.code??null):null;
 const saved=await db.query(`update public.fanpage_publish_requests set status=$3,meta_post_id=$4,error_code=$5,media_bytes=null,updated_at=now()
 where id=$1 and actor_id=$2 and status='sending' returning id::text,status,meta_post_id,error_code`,[id,actorId,result.status,metaId,code]);
 return saved.rows[0]??null;
}
