import {extraGoals} from '@/lib/report-identity';
import {validSale} from '@/lib/ops-sales';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveIdentity} from '@/lib/auth/identity';
import {pool} from '@/db';
import {graphAds,validId} from '@/lib/meta-ad-management';
import {validMap} from '@/lib/ops-analysis';
import {readOps,saveRecord,fetchPeriod} from '@/lib/ops-server';
import {validInsightRequest} from '@/lib/meta-insights';
export const maxDuration=60;
const fail=(error:string)=>Response.json({error},{status:400});
export async function POST(req:Request){
 try{
  if(!await sameOrigin())return fail('Nguồn không hợp lệ.');
  const client=await authClient(),who=await resolveIdentity(client),{data:{user}}=await client.auth.getUser();
  const admin=who.role==='admin';
  if(!user||!who.authenticated||(!admin&&who.role!=='operator'))return fail('Bạn chưa có quyền.');
  const {action,account,since,until,dimension,id,mapping,decision,schedule,sale,code,confirmation,market}=await req.json();
  const available=await pool.query(`select distinct scope,ref from (
   select scope,ref from public.ops_records where kind='snapshot'
   union select account_id,since_date::text||'_'||until_date::text from public.meta_evaluation_runs where status='complete'
   union select account_id,'' from public.meta_ad_account_grants
   ) s where $1::boolean or scope in(select account_id from public.meta_ad_account_grants where user_id=$2) order by ref desc`,[admin,user.id]);
  const all=Array.from(new Set<string>(available.rows.map(x=>x.scope)));
  if(action==='list')return Response.json({admin,periods:available.rows,cron:!!process.env.CRON_SECRET,salesReady:admin&&(process.env.ADS_SALES_SECRET?.length??0)>=32});
  if(account&&(!validId(account)||(!admin&&!all.includes(account))))return fail('Kiểm tra tài khoản.');
  const accounts=account?[account]:all;
  if(!validInsightRequest('ad',since,until))return fail('Kiểm tra khoảng ngày, tối đa 366 ngày.');
  const ref=since+'_'+until;
  if(action==='read'){
   const current=await readOps(accounts,ref);
   const offset=Date.parse(until)-Date.parse(since)+86400000;
   const back=(s:string)=>new Date(Date.parse(s)-offset).toISOString().slice(0,10);
   const previousRef=back(since)+'_'+back(until);
   const previous=await readOps(accounts,previousRef);
   const records=await pool.query("select kind,scope,ref,data from public.ops_records where scope=any($1) and ((kind='decision' and ref like $2) or (kind='sale' and ref between $3 and $4) or kind in ('schedule','market'))",[accounts,ref+':%',since,until+'~']);
   return Response.json({...current,previous,previousRef,records:records.rows.filter(r=>r.kind!=='decision'||r.data.user===user.id),accounts});
  }
  if(action==='metric'&&admin&&validMap(mapping)&&extraGoals.some(x=>x===mapping.objective)){
   const {target,minSpend,minResults}=mapping;
   if(![target,minSpend,minResults].every(v=>Number.isFinite(v)&&v>=0&&v<=1e12)||!target)return fail('Kiểm tra KPI.');
   await saveRecord('metric',mapping.product,mapping.objective,{target,minSpend,minResults,warningMarginPct:null});
   return Response.json({ok:true});
  }
  if(!account)return fail('Chọn một tài khoản.');
  if(action==='sync'){await fetchPeriod(account,since,until);return Response.json({ok:true})}
  if(action==='dimension'&&['daily','country','age','gender','region','publisher_platform','platform_position'].includes(dimension))return Response.json({rows:await fetchPeriod(account,since,until,dimension)});
  if(action==='decision'&&validId(id)&&['Đã xử lý','Bỏ qua','Mở lại'].includes(decision)){
   await saveRecord('decision',account,ref+':'+user.id+':'+id,{decision,user:user.id});
  }else if(!admin)return fail('Cần quản trị viên.');
  else if(action==='pause'&&validId(id)&&confirmation==='PAUSED'){
   const token=process.env.META_SYSTEM_USER_TOKEN||process.env.META_READ_ACCESS_TOKEN||'',v=process.env.META_GRAPH_API_VERSION||'v24.0';
   const ad=await graphAds(token,v,id,{fields:'id,account_id,adset_id,status,name'});
   if(!validId(ad.adset_id)||ad.id!==id||ad.account_id!==account||ad.status!=='ACTIVE')return fail('Quảng cáo đã đổi trạng thái hoặc khác tài khoản.');
   const audit={actor:user.id,id,name:ad.name},request=crypto.randomUUID();
   await saveRecord('pause',account,request,{...audit,state:'pending'});
   try{
    const result=await graphAds(token,v,id,{status:'PAUSED'},'POST');
    if(result.success!==true)throw Error();
    await saveRecord('pause',account,request,{...audit,state:'paused'});
    await saveRecord('decision',account,ref+':'+user.id+':'+id,{decision:'Đã tạm dừng',user:user.id});
   }catch{return fail('Chưa xác nhận kết quả. Đối chiếu trạng thái trên Meta trước khi thao tác lại.')}
  }
  else if(action==='market'&&typeof market==='string'&&market.length<=60&&market.trim())await saveRecord('market',account,'market',{market:market.trim()});
  else if(action==='code'&&validId(id)&&typeof code==='string'&&/^M\d{1,10}$/.test(code))await saveRecord('code',account,id,{code});
  else if(action==='map'&&validId(id)&&validMap(mapping))await saveRecord('map',account,id,mapping);
  else if(action==='schedule'&&schedule?.active&&!process.env.CRON_SECRET)return fail('Vercel chưa cấu hình CRON_SECRET.');
  else if(action==='schedule'&&typeof schedule?.active==='boolean')await saveRecord('schedule',account,'daily',{active:schedule.active,notify:schedule.notify===true});
  else if(action==='sale'&&validSale(sale))
   await saveRecord('sale',account,sale.date+':'+sale.product,{orders:sale.orders,revenue:sale.revenue,cost:sale.cost,product:sale.product,date:sale.date});
  else return fail('Kiểm tra dữ liệu đầu vào.');
  return Response.json({ok:true});
 }catch{return fail('Không tải được dữ liệu. Kiểm tra quyền Meta, tài khoản và khoảng ngày. Kỳ chưa tải đủ sẽ không ghi đè dữ liệu cũ.')}
}
