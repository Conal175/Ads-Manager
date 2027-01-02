import {validatePhotoSet} from './page-multi-photo';import type {PreparedMedia} from './page-post-media';
import {validateTextPost,type TextPostPlan} from './page-post-publisher';
type Queryable={query:(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>};
/** Caller must wrap this operation in one database transaction. */
export async function createPhotoReview(db:Queryable,actor:string,id:string,plan:TextPostPlan,photos:PreparedMedia[],now=Date.now()){
 const invalid=validateTextPost(plan,now)||validatePhotoSet(photos);if(invalid)throw Error(invalid);
 await db.query(`update public.fanpage_multi_photo_items i set bytes=null from public.fanpage_multi_photo_reviews r where i.review_id=r.id and r.actor_id=$1 and r.status='review' and r.expires_at<now() and i.bytes is not null`,[actor]);
 const result=await db.query(`insert into public.fanpage_multi_photo_reviews(id,actor_id,page_id,message,scheduled_at,photo_count,expires_at) values($1,$2,$3,$4,$5,$6,now()+interval '10 minutes') returning id::text,page_id,message,scheduled_at,photo_count,expires_at`,[id,actor,plan.pageId,plan.message,plan.timing.kind==='scheduled'?plan.timing.at:null,photos.length]);
 for(let position=0;position<photos.length;position++){const p=photos[position];await db.query('insert into public.fanpage_multi_photo_items(review_id,position,name,mime_type,bytes) values($1,$2,$3,$4,$5)',[id,position,p.name,p.mimeType,Buffer.from(p.bytes)]);}
 return result.rows[0];
}
/** Caller must wrap claim and loading the photo bytes in one transaction. */
export async function claimPhotoReview(db:Queryable,actor:string,id:string){
 const result=await db.query(`update public.fanpage_multi_photo_reviews set status='sending',updated_at=now() where id=$1 and actor_id=$2 and status='review' and expires_at>now() returning id::text,page_id,message,scheduled_at,photo_count`,[id,actor]);
 const review=result.rows[0];if(!review)return null;
 const items=await db.query('select position,name,mime_type,bytes from public.fanpage_multi_photo_items where review_id=$1 order by position',[id]);
 if(items.rows.length!==review.photo_count||items.rows.some((item,index)=>item.position!==index||!(item.bytes instanceof Uint8Array)))throw Error('Bản xem lại không đầy đủ.');
 const photos=items.rows.map(i=>({name:String(i.name),mimeType:i.mime_type as PreparedMedia['mimeType'],bytes:new Uint8Array(i.bytes as Uint8Array)}));
 if(validatePhotoSet(photos))throw Error('Bản xem lại không hợp lệ.');return {review,photos};
}
/** Caller must wrap the final status and clearing media bytes in one transaction. */
export async function finishPhotoReview(db:Queryable,actor:string,id:string,result:{status:'accepted';id:string}|{status:'rejected';code?:number}|{status:'unknown'}){
 const saved=await db.query(`update public.fanpage_multi_photo_reviews set status=$3,meta_post_id=$4,error_code=$5,updated_at=now() where id=$1 and actor_id=$2 and status='sending' returning id::text`,[id,actor,result.status,result.status==='accepted'?result.id:null,result.status==='rejected'?result.code??null:null]);
 if(saved.rows.length)await db.query('update public.fanpage_multi_photo_items set bytes=null where review_id=$1',[id]);return saved.rows[0]??null;
}
export async function readPhotoPreview(db:Queryable,actor:string,id:string,position:number){
 const result=await db.query(`select i.name,i.mime_type,i.bytes from public.fanpage_multi_photo_items i join public.fanpage_multi_photo_reviews r on r.id=i.review_id where r.id=$1 and r.actor_id=$2 and r.status='review' and r.expires_at>now() and i.position=$3`,[id,actor,position]);return result.rows[0]??null;
}
