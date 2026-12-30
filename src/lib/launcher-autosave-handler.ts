import {NextRequest,NextResponse} from 'next/server';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {AppRole} from '@/lib/auth/policy';

type Deps={sameOrigin:()=>Promise<boolean>;authClient:()=>Promise<SupabaseClient>;resolveIdentity:(c:SupabaseClient)=>Promise<{authenticated:boolean;role:AppRole|null}>;pool:{query:(sql:string,params?:unknown[])=>Promise<{rows:any[];rowCount:number|null}>}};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function createLauncherAutosaveHandlers(deps:Deps){
 async function authorize(write:boolean){
  if(write && !await deps.sameOrigin())return {error:reply({error:'Nguồn yêu cầu không hợp lệ.'},403)};
  const client=await deps.authClient(),identity=await deps.resolveIdentity(client);
  if(!identity.authenticated)return {error:reply({error:'Vui lòng đăng nhập.'},401)};
  if(identity.role!=='admin'&&identity.role!=='operator')return {error:reply({error:'Không có quyền.'},403)};
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return {error:reply({error:'Vui lòng đăng nhập.'},401)};
  return {userId:user.id};
 }
 async function GET(){try{
  const auth=await authorize(false);if(auth.error)return auth.error;
  const result=await deps.pool.query('select version,payload,updated_at from public.launcher_working_drafts where user_id=$1',[auth.userId]);
  return reply({owner:auth.userId,draft:result.rows[0]??null});
 }catch{return reply({error:'Không thể tải bản nháp tự lưu.'},503);}}
 async function PUT(req:NextRequest){try{
  const auth=await authorize(true);if(auth.error)return auth.error;
  const body=await req.json();
  if(!body||typeof body!=='object'||!Number.isSafeInteger(body.version)||body.version<0||!body.payload||typeof body.payload!=='object'||Array.isArray(body.payload)||!['flow1_drive','flow2_post_id','flow3_video_id'].includes(body.payload.flowType)||JSON.stringify(body.payload).length>500000)return reply({error:'Dữ liệu bản nháp không hợp lệ.'},400);
  const params=[auth.userId,JSON.stringify(body.payload),body.version];
  const result=body.version===0
   ? await deps.pool.query('insert into public.launcher_working_drafts(user_id,payload) values($1,$2::jsonb) on conflict(user_id) do nothing returning version,updated_at',params.slice(0,2))
   : await deps.pool.query('update public.launcher_working_drafts set payload=$2::jsonb,version=version+1,updated_at=now() where user_id=$1 and version=$3 returning version,updated_at',params);
  if(!result.rowCount)return reply({error:'Bản nháp đã thay đổi ở nơi khác. Cần đối chiếu trước khi tiếp tục.'},409);
  return reply({draft:result.rows[0]});
 }catch{return reply({error:'Không thể xác nhận kết quả lưu. Cần đối chiếu bản trên máy chủ.'},503);}}
 return {GET,PUT};
}
