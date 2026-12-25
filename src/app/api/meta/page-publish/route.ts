import {pagePostDriveRoot} from '@/services/page-drive-inventory';
import {randomUUID} from 'node:crypto';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool,db} from '@/db';
import {systemSettings} from '@/db/schema';
import {resolveEffectiveSecrets} from '@/lib/api-utils';
import {loadDrivePostMedia} from '@/services/page-post-drive';
import {MAX_POST_MEDIA_BYTES,publishSingleMedia,validatePostMedia,type PreparedMedia} from '@/lib/page-post-media';
import {createPostReview,claimPostReview,finishPostRequest} from '@/lib/page-post-requests';
import {publishTextPost,validateTextPost,type TextPostPlan} from '@/lib/page-post-publisher';
import type {PageFeedOptions} from '@/lib/page-feed-options';
import {resolvePageToken} from '@/lib/page-publish-token';
import {createPageDriveVideoService} from '@/services/page-drive-video';
import {createDriveVideoReview,validateReviewedDriveVideo} from '@/lib/page-drive-video-reviews';
import {uploadReviewedDriveVideo} from '@/lib/page-video-upload';
export const dynamic='force-dynamic';
export const maxDuration=300;
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(req:Request){
 if(!(await sameOrigin()))return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 let actor:string;
 try {const client=await authClient();const identity=await resolveIdentity(client);if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên được đăng bài.'},403);const {data:{user},error}=await client.auth.getUser();if(error||!user)return reply({error:'Vui lòng đăng nhập.'},401);actor=user.id;}catch{return reply({error:'Không thể xác thực.'},503);}
 let body:any,upload:File|null=null;
 try{
  if(req.headers.get('content-type')?.startsWith('multipart/form-data')){
   const length=Number(req.headers.get('content-length'));if(!Number.isFinite(length)||length<=0||length>MAX_POST_MEDIA_BYTES+100_000)return reply({error:'File vượt giới hạn 3 MB hoặc thiếu kích thước yêu cầu.'},413);
   const form=await req.formData();const payload=form.get('payload');const file=form.get('file');
   if(typeof payload!=='string'||!(file instanceof File)||file.size>MAX_POST_MEDIA_BYTES)return reply({error:'File không hợp lệ hoặc vượt 3 MB.'},400);
   body=JSON.parse(payload);upload=file;
  }else body=await req.json();
 }catch{return reply({error:'Yêu cầu không hợp lệ.'},400);}
 if(!body||typeof body!=='object')return reply({error:'Yêu cầu không hợp lệ.'},400);
 try{
  if(body.action==='mediaPreview'){
   if(typeof body.id!=='string'||!uuid.test(body.id))return reply({error:'Yêu cầu không hợp lệ.'},400);
   const found=await pool.query("select media_bytes,media_type from public.fanpage_publish_requests where id=$1 and actor_id=$2 and status='review' and expires_at>now()",[body.id,actor]);
   const row=found.rows[0];if(!row?.media_bytes||!['image/jpeg','image/png','video/mp4'].includes(row.media_type))return reply({error:'Không có media xem trước.'},404);
   return new Response(row.media_bytes,{headers:{'Content-Type':row.media_type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});
  }
  if(body.action==='history'){
   if(typeof body.pageId!=='string'||!/^\d{1,30}$/.test(body.pageId))return reply({error:'ID Trang không hợp lệ.'},400);
   const result=await pool.query("select id::text,message,scheduled_at,media_name,media_type,status,meta_post_id,error_code,created_at from public.fanpage_publish_requests where actor_id=$1 and page_id=$2 and status<>'review' order by created_at desc limit 20",[actor,body.pageId]);
   return reply({requests:result.rows});
  }
  if(body.action==='review'){
   if(typeof body.pageId!=='string'||typeof body.message!=='string'||!['now','scheduled'].includes(body.timing))return reply({error:'Yêu cầu xem lại không hợp lệ.'},400);
   const plan:TextPostPlan={pageId:body.pageId,message:body.message,timing:body.timing==='now'?{kind:'now'}:{kind:'scheduled',at:body.scheduledAt},options:body.options};
   const invalid=validateTextPost(plan);if(invalid)return reply({error:invalid},400);
   if(plan.options&&(body.media!==undefined||upload))return reply({error:'Tùy chọn liên kết, nút, địa điểm và cảm xúc chỉ dùng cho bài không có ảnh/video.'},400);
   // Large Drive videos are stored as a versioned reference, not as database bytes.
   if(body.media?.source==='drive'&&body.media.file?.mimeType==='video/mp4'&&Number(body.media.file?.sizeBytes)>MAX_POST_MEDIA_BYTES){
    if(upload)return reply({error:'File Drive không hợp lệ.'},400);
    const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings);
    if(!secrets.googleServiceAccountJson||!pagePostDriveRoot(secrets.googleDriveRootFolderId))return reply({error:'Chưa cấu hình Drive.'},400);
    try{
     const service=await createPageDriveVideoService(secrets.googleServiceAccountJson,pagePostDriveRoot(secrets.googleDriveRootFolderId));
     const selection=await service.review(body.media.file);
     const review=await createDriveVideoReview(pool,actor,randomUUID(),plan.pageId,plan.message,plan.timing.kind==='scheduled'?plan.timing.at:null,selection);
     return reply({review:{...review,drive_video:true}});
    }catch{return reply({error:'Không thể xác minh video Drive. Hãy quét lại và chọn video MP4 dưới 100 MB.'},400);}
   }
   let media:PreparedMedia|undefined;
   if(body.media?.source==='device'){
    if(!upload||upload.size===0)return reply({error:'Chưa chọn file.'},400);
    media={name:upload.name,mimeType:upload.type as PreparedMedia['mimeType'],bytes:new Uint8Array(await upload.arrayBuffer())};
    const invalid=validatePostMedia(media);if(invalid)return reply({error:invalid},400);
   }else if(body.media?.source==='drive'){
    if(upload||!body.media.file||typeof body.media.file!=='object')return reply({error:'File Drive không hợp lệ.'},400);
    const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings);
    if(!secrets.googleServiceAccountJson||!pagePostDriveRoot(secrets.googleDriveRootFolderId))return reply({error:'Chưa cấu hình Drive.'},400);
    try{media=await loadDrivePostMedia(secrets.googleServiceAccountJson,pagePostDriveRoot(secrets.googleDriveRootFolderId),body.media.file);}catch{return reply({error:'Không thể tải file Drive, file đã thay đổi hoặc không hợp lệ. Hãy quét lại và kiểm tra giới hạn 3 MB.'},400);}
   }else if(body.media!==undefined||upload)return reply({error:'Nguồn media không hợp lệ.'},400);
   const review=await createPostReview(pool,actor,randomUUID(),plan.pageId,plan.message,plan.timing.kind==='scheduled'?plan.timing.at:null,media,plan.options);
   return reply({review});
  }
  if(body.action==='confirm'){
   if(body.confirm!==true||typeof body.id!=='string'||!uuid.test(body.id))return reply({error:'Cần xác nhận yêu cầu hợp lệ.'},400);
   const review=await claimPostReview(pool,actor,body.id);
   if(!review)return reply({error:'Yêu cầu đã hết hạn hoặc đã được xử lý. Kiểm tra lịch sử trước khi thao tác lại.'},409);
   const schedule=review.scheduled_at?new Date(String(review.scheduled_at)).toISOString():null;
   const plan:TextPostPlan={pageId:String(review.page_id),message:String(review.message),timing:schedule?{kind:'scheduled',at:schedule}:{kind:'now'},options:review.feed_options as PageFeedOptions|undefined};
   if(review.feed_options===null)delete plan.options;
   const invalid=validateTextPost(plan) || (plan.options&&(review.media_name||review.drive_video)?'Tùy chọn feed không hỗ trợ media.':null) || (review.media_name && !review.media_bytes && !review.drive_video ? 'Media không còn khả dụng.' : null);
   if(invalid){await finishPostRequest(pool,actor,body.id,{status:'rejected'});return reply({status:'rejected',error:`${invalid} Chưa gửi Meta.`},400);}
   const direct=process.env.META_PAGE_ACCESS_TOKEN?.trim();const base=direct||process.env.META_READ_ACCESS_TOKEN?.trim();const version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
   let pageToken:string;
   try{if(!base)throw new Error('Chưa cấu hình token Meta.');pageToken=(await resolvePageToken(plan.pageId,base,version,direct?(process.env.META_PAGE_ID?.trim()||'1021477151048015'):undefined)).token;}
   catch{await finishPostRequest(pool,actor,body.id,{status:'rejected'});return reply({status:'rejected',error:'Không thể xác minh quyền Trang hoặc lấy Page token; chưa gửi bài.'},502);}
   if(review.drive_video){
    if(!validateReviewedDriveVideo(review.drive_video)){await finishPostRequest(pool,actor,body.id,{status:'rejected'});return reply({status:'rejected',error:'Bản xem lại không hợp lệ; chưa gửi Meta.'},400);}
    let source;
    try{const [settings]=await db.select().from(systemSettings).limit(1);const secrets=resolveEffectiveSecrets(settings);if(!secrets.googleServiceAccountJson||!pagePostDriveRoot(secrets.googleDriveRootFolderId))throw Error('Drive not configured');const service=await createPageDriveVideoService(secrets.googleServiceAccountJson,pagePostDriveRoot(secrets.googleDriveRootFolderId));source=await service.open(review.drive_video);}catch{await finishPostRequest(pool,actor,body.id,{status:'rejected'});return reply({status:'rejected',error:'Video Drive đã thay đổi hoặc không còn được phép truy cập; chưa gửi Meta.'},400);}
    let videoResult;
    try{videoResult=await uploadReviewedDriveVideo({...plan,video:review.drive_video.video},pageToken,version,source);}catch{videoResult={status:'unknown' as const};}
    const result=videoResult.status==='accepted'?{status:'accepted' as const,id:videoResult.videoId}:videoResult.status==='rejected'?{status:'rejected' as const}:{status:'unknown' as const};
    try{await finishPostRequest(pool,actor,body.id,result);}catch{return reply({status:'unknown',error:'Không lưu được kết quả. Kiểm tra Trang trước khi thử lại.'},503);}
    return reply(result,result.status==='accepted'?200:result.status==='rejected'?422:502);
   }
   let result;try{result=review.media_bytes?await publishSingleMedia({...plan,media:{name:String(review.media_name),mimeType:review.media_type as PreparedMedia['mimeType'],bytes:new Uint8Array(review.media_bytes as Buffer)}},pageToken,version):await publishTextPost(plan,pageToken,version);}catch{await finishPostRequest(pool,actor,body.id,{status:'rejected'});return reply({status:'rejected',error:'Cấu hình hoặc thời gian không hợp lệ; chưa gửi bài.'},400);}
   try{await finishPostRequest(pool,actor,body.id,result);}catch{return reply({status:'unknown',error:'Không lưu được kết quả. Kiểm tra Trang và lịch sử trước khi thử lại.'},503);}
   return reply(result,result.status==='accepted'?200:result.status==='rejected'?422:502);
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 }catch{return reply({error:'Không thể xử lý yêu cầu. Nếu đã xác nhận gửi, hãy kiểm tra lịch sử và Trang trước khi thử lại.'},503);}
}
