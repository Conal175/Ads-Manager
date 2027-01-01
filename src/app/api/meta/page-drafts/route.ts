import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveSession} from '@/lib/auth/identity';
import {pool} from '@/db';
import {listPageDrafts,savePageDraft,validDraftMessage,validDraftPageId} from '@/lib/page-post-drafts';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request) {
 if(!(await sameOrigin()))return reply({error:'Nguồn yêu cầu không hợp lệ.'},403);
 try {
  const client=await authClient();
  const identity=await resolveSession(client);
  if(!identity.authenticated)return reply({error:'Vui lòng đăng nhập.'},401);
  if(identity.role!=='admin')return reply({error:'Chỉ quản trị viên được quản lý nháp fanpage.'},403);
  const {user}=identity;
  if(!user)return reply({error:'Vui lòng đăng nhập.'},401);
  const body=await request.json();
  if(!body||!validDraftPageId(body.pageId))return reply({error:'ID Trang không hợp lệ.'},400);
  if(body.action==='list')return reply({drafts:await listPageDrafts(pool,user.id,body.pageId)});
  if(body.action==='save') {
   if(!validDraftMessage(body.message))return reply({error:'Nhập nội dung không trống, tối đa 20.000 ký tự.'},400);
   return reply({draft:await savePageDraft(pool,user.id,body.pageId,body.message)});
  }
  return reply({error:'Thao tác không hợp lệ.'},400);
 } catch {return reply({error:'Không thể xử lý nháp. Kiểm tra cấu hình lưu trữ và thử lại.'},500);}
}
