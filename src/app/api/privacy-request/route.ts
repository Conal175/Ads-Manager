import {pool} from '@/db';
import {sameOrigin} from '@/lib/auth/server';
export async function POST(req:Request){
 if(!await sameOrigin()||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||0)>8192)return new Response(null,{status:403});
 try{
  const input=await req.json();
  const email=String(input.email||'').trim().toLowerCase(),details=String(input.details||'').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||details.length<8||details.length>1200||/EAA\w{20}|Bearer\s+\S+|access_token=/i.test(details))return Response.json({error:'Kiểm tra lại email, nội dung và bỏ thông tin bí mật.'},{status:400});
  const id=crypto.randomUUID();
  const r=await pool.query(`insert into public.privacy_requests(id,email,details)
    select $1,$2,$3 where not exists (select 1 from public.privacy_requests where email=$2 and created_at>now()-interval '5 minutes')
    and (select count(*) from public.privacy_requests where created_at>now()-interval '1 hour')<100 returning id`,[id,email,details]);
  if(!r.rows.length)return Response.json({error:'Vui lòng chờ trước khi gửi lại.'},{status:429});
  return Response.json({id});
 }catch{return Response.json({error:'Chưa tiếp nhận được yêu cầu. Hãy thử lại sau.'},{status:503})}
}