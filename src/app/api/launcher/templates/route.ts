import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool} from '@/db';
import {personalTemplate} from '@/lib/personal-template';

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 try{
  if(!await sameOrigin())return reply({error:'Nguồn không hợp lệ.'},403);
  const client=await authClient(),identity=await resolveIdentity(client);
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user||!identity.authenticated||!['admin','operator'].includes(identity.role||''))return reply({error:'Không có quyền.'},403);
  const b=await req.json(),uid=user.id;
  if(b.action==='numbers'){
   const ids=b.ids;
   if(!Array.isArray(ids)||!ids.length||ids.length>100||ids.some(k=>typeof k!=='string'||!/^[a-f0-9-]{36}$/.test(k)))return reply({error:'Mã chiến dịch không hợp lệ'},400);
   const result=await pool.query(`insert into public.launcher_numbers(campaign,owner_id)
    select k,$1 from unnest($2::uuid[]) k on conflict(campaign) do update set owner_id=excluded.owner_id
    where launcher_numbers.owner_id=excluded.owner_id returning campaign,serial_no`,[uid,ids]);
   return reply({numbers:Object.fromEntries(result.rows.map(x=>[x.campaign,'C'+String(x.serial_no).padStart(2,'0')]))});
  }
  if(b.action==='pin'){
   if(!b.id)await pool.query('delete from public.launcher_defaults where owner_id=$1',[uid]);
   else if(!(await pool.query('insert into public.launcher_defaults select owner_id,id from public.launcher_user_templates where owner_id=$1 and id=$2 on conflict(owner_id) do update set template_id=excluded.template_id',[uid,b.id])).rowCount)return reply({error:'Không tìm thấy mẫu'},404);
   return reply({ok:true});
  }
  if(b.action==='list'){
   const result=await pool.query('select id,name,config,updated_at,exists(select 1 from public.launcher_defaults d where d.owner_id=$1 and d.template_id=id) as pinned from public.launcher_user_templates where owner_id=$1 order by updated_at desc',[uid]);
   return reply({items:result.rows});
  }
  if(b.action==='remove'){
   await pool.query('delete from public.launcher_user_templates where owner_id=$1 and id=$2',[uid,b.id]);
   return reply({ok:true});
  }
  if(b.action!=='save'||typeof b.name!=='string'||!b.name.trim()||b.name.length>100||!b.config)return reply({error:'Đặt tên cấu hình từ 1 đến 100 ký tự.'},400);
  const config=personalTemplate(b.config);
  if(!config.productCode||config.adAccountIds.length>100||JSON.stringify(config).length>100000)return reply({error:'Chọn sản phẩm và kiểm tra kích thước cấu hình.'},400);
  const values=[uid,b.name.trim(),JSON.stringify(config)];
  const result=b.id?await pool.query("update public.launcher_user_templates set name=$2,config=$3::jsonb,updated_at=date_trunc('milliseconds',now()) where owner_id=$1 and id=$4 and updated_at=$5::timestamptz returning id",[...values,b.id,b.version])
   :await pool.query("insert into public.launcher_user_templates(owner_id,name,config,updated_at) values($1,$2,$3::jsonb,date_trunc('milliseconds',now())) returning id",values);
  if(!result.rowCount)return reply({error:'Cấu hình đã thay đổi. Mở lại để cập nhật.'},409);
  return reply({ok:true});
 }catch(e){return reply({error:(e as {code?:string}).code==='23505'?'Tên đã có. Chọn tên khác hoặc cập nhật mẫu cũ.':'Không thể xử lý cấu hình. Thử lại sau.'},400)}
}
