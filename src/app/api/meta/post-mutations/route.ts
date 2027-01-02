import {randomUUID} from 'node:crypto';
import {authClient,sameOrigin} from '@/lib/auth/server';import {resolveIdentity} from '@/lib/auth/identity';import {pool} from '@/db';
import {resolvePageToken} from '@/lib/page-publish-token';import {sendPostMutation,validatePostMutation,type PostMutation} from '@/lib/page-post-mutations';
import {createMutationReview,claimMutationReview,finishMutationReview} from '@/lib/page-post-mutation-reviews';
export const dynamic='force-dynamic';
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function currentPost(pageId:string,postId:string,token:string,version:string){
 const url=new URL(`https://graph.facebook.com/${version}/${postId}`);url.searchParams.set('fields','id,message');
 const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 const data=await response.json();if(!response.ok||data.id!==postId||!postId.startsWith(`${pageId}_`)||typeof data.message!=='string')throw Error('Không thể đọc nội dung bài để xác minh.');
 return data.message as string;
}
export async function POST(req:Request){
 if(!(await sameOrigin()))return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 let actor:string;try{const client=await authClient(),identity=await resolveIdentity(client);if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên được thực hiện.'},403);const {data:{user},error}=await client.auth.getUser();if(error||!user)return reply({error:'Vui lòng đăng nhập.'},401);actor=user.id;}catch{return reply({error:'Không thể xác thực.'},503);}
 let body:any;try{body=await req.json();}catch{return reply({error:'Yêu cầu không hợp lệ.'},400);}
 const direct=process.env.META_PAGE_ACCESS_TOKEN?.trim(),base=direct||process.env.META_READ_ACCESS_TOKEN?.trim(),version=process.env.META_GRAPH_API_VERSION?.trim()||'v24.0';
 if(!base)return reply({error:'Chưa cấu hình Meta.'},503);
 try{
  if(body?.action==='review'){
   if(typeof body.pageId!=='string'||typeof body.postId!=='string'||!['edit','delete'].includes(body.kind)||(body.kind==='edit'&&typeof body.message!=='string'))return reply({error:'Yêu cầu không hợp lệ.'},400);
   const action:PostMutation=body.kind==='edit'?{kind:'edit',pageId:body.pageId,postId:body.postId,message:body.message}:{kind:'delete',pageId:body.pageId,postId:body.postId};
   const invalid=validatePostMutation(action);if(invalid)return reply({error:invalid},400);
   const {token,name}=await resolvePageToken(action.pageId,base,version,direct?(process.env.META_PAGE_ID?.trim()||'1021477151048015'):undefined);
   const oldMessage=await currentPost(action.pageId,action.postId,token,version);
   if(action.kind==='edit'&&oldMessage===action.message)return reply({error:'Nội dung mới không thay đổi.'},400);
   const review=await createMutationReview(pool,actor,randomUUID(),action,oldMessage);return reply({review,pageName:name});
  }
  if(body?.action==='confirm'){
   if(body.confirm!==true||typeof body.id!=='string'||!uuid.test(body.id))return reply({error:'Cần xác nhận hợp lệ.'},400);
   const row=await claimMutationReview(pool,actor,body.id);if(!row)return reply({error:'Bản xem lại đã hết hạn hoặc được xử lý. Kiểm tra Trang trước khi thử lại.'},409);
   const action:PostMutation=row.action==='edit'?{kind:'edit',pageId:String(row.page_id),postId:String(row.post_id),message:String(row.new_message)}:{kind:'delete',pageId:String(row.page_id),postId:String(row.post_id)};
   let pageToken:string;try{if(validatePostMutation(action))throw Error();pageToken=(await resolvePageToken(action.pageId,base,version,direct?(process.env.META_PAGE_ID?.trim()||'1021477151048015'):undefined)).token;const latest=await currentPost(action.pageId,action.postId,pageToken,version);if(latest!==row.old_message)throw Error();}catch{await finishMutationReview(pool,actor,body.id,'rejected');return reply({status:'rejected',error:'Không thể xác minh hoặc bài đã thay đổi; chưa gửi sửa/xóa. Tải lại bài trước khi thử.'},409);}
   let result;try{result=await sendPostMutation(action,pageToken,version);}catch{result={status:'unknown' as const};}
   try{await finishMutationReview(pool,actor,body.id,result.status,'code' in result?result.code:undefined);}catch{return reply({status:'unknown',error:'Không lưu được kết quả. Kiểm tra Trang trước khi thử lại.'},503);}
   return reply(result,result.status==='accepted'?200:result.status==='rejected'?422:502);
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 }catch{return reply({error:'Không thể đọc hoặc xử lý bài. Nếu đã xác nhận, hãy kiểm tra Trang trước khi thử lại.'},503);}
}
