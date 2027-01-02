import {randomUUID} from 'node:crypto';import {authClient,sameOrigin} from '@/lib/auth/server';import {resolveIdentity} from '@/lib/auth/identity';import {pool,db} from '@/db';import {systemSettings} from '@/db/schema';import {resolveEffectiveSecrets} from '@/lib/api-utils';import {pagePostDriveRoot} from '@/services/page-drive-inventory';import {loadDrivePostMedia} from '@/services/page-post-drive';import {validateTextPost,type TextPostPlan} from '@/lib/page-post-publisher';import {validatePhotoSet,publishPhotoSet} from '@/lib/page-multi-photo';import type {PreparedMedia} from '@/lib/page-post-media';import {resolvePageToken} from '@/lib/page-publish-token';import {createPhotoReview,claimPhotoReview,finishPhotoReview,readPhotoPreview} from '@/lib/page-multi-photo-reviews';
export const dynamic='force-dynamic';export const maxDuration=300;
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(req:Request){
 // Keep this experimental workflow unavailable until retention, race handling and Meta scheduling are verified.
 if(process.env.PAGE_MULTI_PHOTO_ENABLED!=='true')return reply({error:'Tính năng nhiều ảnh đang được hoàn thiện, chưa mở sử dụng.'},503);
 if(!(await sameOrigin()))return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 let actor:string;try{const client=await authClient(),identity=await resolveIdentity(client);if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên được đăng bài.'},403);const {data:{user},error}=await client.auth.getUser();if(error||!user)return reply({error:'Vui lòng đăng nhập.'},401);actor=user.id;}catch{return reply({error:'Không thể xác thực.'},503);}
 let body:any,form:FormData|null=null;
 try{if(req.headers.get('content-type')?.startsWith('multipart/form-data')){const size=Number(req.headers.get('content-length'));if(!Number.isFinite(size)||size<=0||size>3_200_000)return reply({error:'Tổng kích thước ảnh hoặc yêu cầu vượt giới hạn.'},413);form=await req.formData();const payload=form.get('payload');if(typeof payload!=='string')throw Error();body=JSON.parse(payload);}else body=await req.json();}catch{return reply({error:'Yêu cầu không hợp lệ.'},400);}
 try{
  if(body?.action==='review'){
   if(typeof body.pageId!=='string'||typeof body.message!=='string'||!['now','scheduled'].includes(body.timing)||!Array.isArray(body.photos)||body.photos.length<2||body.photos.length>4)return reply({error:'Chọn 2–4 ảnh hợp lệ.'},400);
   const plan:TextPostPlan={pageId:body.pageId,message:body.message,timing:body.timing==='now'?{kind:'now'}:{kind:'scheduled',at:body.scheduledAt}};const invalid=validateTextPost(plan);if(invalid)return reply({error:invalid},400);
   const photos:PreparedMedia[]=[];let secrets:ReturnType<typeof resolveEffectiveSecrets>|undefined;
   for(let i=0;i<body.photos.length;i++){
    const item=body.photos[i];if(item?.source==='device'){const f=form?.get(`photo${i}`);if(!(f instanceof File)||f.size===0||f.size>3_000_000)return reply({error:'Ảnh thiết bị không hợp lệ.'},400);photos.push({name:f.name,mimeType:f.type as PreparedMedia['mimeType'],bytes:new Uint8Array(await f.arrayBuffer())});}
    else if(item?.source==='drive'&&item.file&&typeof item.file==='object'){if(!secrets){const [settings]=await db.select().from(systemSettings).limit(1);secrets=resolveEffectiveSecrets(settings);}const root=pagePostDriveRoot(secrets.googleDriveRootFolderId);if(!root||!secrets.googleServiceAccountJson)return reply({error:'Chưa cấu hình Drive.'},400);photos.push(await loadDrivePostMedia(secrets.googleServiceAccountJson,root,item.file));}
    else return reply({error:'Nguồn ảnh không hợp lệ.'},400);
   }
   const error=validatePhotoSet(photos);if(error)return reply({error},400);
   const client=await pool.connect();try{await client.query('begin');const review=await createPhotoReview(client,actor,randomUUID(),plan,photos);await client.query('commit');return reply({review,photos:photos.map(p=>({name:p.name,mimeType:p.mimeType}))});}catch(e){await client.query('rollback');throw e;}finally{client.release();}
  }
  if(body?.action==='preview'){
   if(typeof body.id!=='string'||!uuid.test(body.id)||!Number.isInteger(body.position)||body.position<0||body.position>3)return reply({error:'Yêu cầu không hợp lệ.'},400);
   const photo=await readPhotoPreview(pool,actor,body.id,body.position);if(!photo||!(photo.bytes instanceof Uint8Array)||!['image/jpeg','image/png'].includes(String(photo.mime_type)))return reply({error:'Không có ảnh xem lại.'},404);
   return new Response(new Uint8Array(photo.bytes),{headers:{'Content-Type':String(photo.mime_type),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(body?.action==='confirm'){
   if(body.confirm!==true||typeof body.id!=='string'||!uuid.test(body.id))return reply({error:'Cần xác nhận hợp lệ.'},400);
   let claimed;const client=await pool.connect();try{await client.query('begin');claimed=await claimPhotoReview(client,actor,body.id);await client.query('commit');}catch(e){await client.query('rollback');throw e;}finally{client.release();}
   if(!claimed)return reply({error:'Bản xem lại hết hạn hoặc đã xử lý; kiểm tra Facebook trước khi thử lại.'},409);
   const {review,photos}=claimed,plan:TextPostPlan={pageId:String(review.page_id),message:String(review.message),timing:review.scheduled_at?{kind:'scheduled',at:new Date(String(review.scheduled_at)).toISOString()}:{kind:'now'}};
   const direct=process.env.META_PAGE_ACCESS_TOKEN?.trim(),base=direct||process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';let result;
   try{if(!base||validateTextPost(plan))throw Error();const token=(await resolvePageToken(plan.pageId,base,version,direct?(process.env.META_PAGE_ID?.trim()||'1021477151048015'):undefined)).token;result=await publishPhotoSet(plan,photos,token,version);}catch{result={status:'unknown' as const};}
   const finish=await pool.connect();try{await finish.query('begin');await finishPhotoReview(finish,actor,body.id,result);await finish.query('commit');}catch{await finish.query('rollback');return reply({status:'unknown',error:'Không lưu được kết quả. Kiểm tra Facebook trước khi thử lại.'},503);}finally{finish.release();}
   return reply(result,result.status==='accepted'?200:result.status==='rejected'?422:502);
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 }catch{return reply({error:'Không thể xử lý ảnh. Nếu đã xác nhận, hãy kiểm tra Facebook trước khi thử lại.'},503);}
}
