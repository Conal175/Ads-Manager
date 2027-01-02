import {historyWindow,splitHistory} from '@/lib/report-history';
import {settingKey} from '@/lib/report-device';
import {enrich} from '@/lib/ops-enrich';
import {freshImage} from '@/lib/creative-cache';
import type {Row} from '@/lib/meta-report';
import type {Raw} from '@/lib/ops-analysis';
import {validRule} from '@/lib/campaign-advice';
import {extraGoals} from '@/lib/report-identity';
import {validSale} from '@/lib/ops-sales';
import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveSession} from '@/lib/auth/identity';
import {pool} from '@/db';
import {graphAds,validId} from '@/lib/meta-ad-management';
import {validMap} from '@/lib/ops-analysis';
import {listAccounts} from '@/lib/report-accounts';
import {dailyReport,liveReport,saveRecord,fetchPeriod} from '@/lib/ops-server';
import {validInsightRequest} from '@/lib/meta-insights';
export const maxDuration=60;
const fail=(error:string)=>Response.json({error},{status:400});
export async function POST(req:Request){
 try{
  if(!await sameOrigin())return fail('Nguồn không hợp lệ.');
  const client=await authClient(),who=await resolveSession(client),{user}=who;
  const admin=who.role==='admin';
  if(!user||!who.authenticated||(!admin&&who.role!=='operator'))return fail('Bạn chưa có quyền.');
  const started=new Date().toISOString();
  const {known,deliveryKnown,key,value,owner,rule,ruleKey,revision,selected,action,account,since,until,dimension,id,mapping,decision,schedule,sale,code,confirmation,market}=await req.json();
  const available=admin&&action!=='bootstrap'&&action!=='list'?{rows:[]}:await pool.query('select distinct account_id from public.meta_ad_account_grants where $1::boolean or user_id=$2',[admin,user.id]);
  const all=available.rows.map(x=>String(x.account_id));
  if(action==='adviceRules'){
   const saved=await pool.query("select ref,data from public.ops_records where kind='advice_rule' and scope=$1",[user.id]);
   return Response.json({rules:Object.fromEntries(saved.rows.map(x=>[x.ref,x.data]))});
  }
  if(action==='adviceDelete'){
   if(typeof ruleKey!=='string'||!ruleKey||ruleKey.length>300)return fail('Kiểm tra quy tắc.');
   await pool.query("delete from public.ops_records where kind='advice_rule' and scope=$1 and ref=$2",[user.id,ruleKey]);
   return Response.json({ok:true});
  }
  if(action==='adviceSave'){
   let key;
   try{key=JSON.parse(ruleKey)}catch{return fail('Mục tiêu không hợp lệ.')}
   if(!Array.isArray(key)||![2,4].includes(key.length)||!key.every(x=>typeof x==='string')||!key[0]||!/^[A-Z]{3}$/.test(key[1])||key[2]&&(!validId(key[2])||!admin&&!all.includes(key[2])))return fail('Kiểm tra tài khoản và mục tiêu.');
   if(typeof ruleKey!=='string'||ruleKey.length>300||!validRule(rule))return fail('Kiểm tra ngưỡng đã nhập.');
   await saveRecord('advice_rule',user.id,ruleKey,rule);
   return Response.json({ok:true});
  }
  if(owner&&owner!==user.id)return fail('Phiên đăng nhập đã thay đổi.');
  if(action==='setting'){
   if(typeof key!=='string'||!settingKey(key,user.id)||typeof value!=='string'||value.length>32000)return fail('Thiết lập không hợp lệ.');
   if(!key.endsWith(':level')){
    const obj=JSON.parse(value);
    if(!obj||typeof obj!=='object'||(key.includes('layout-')&&(!Array.isArray(obj.cols)||!obj.widths||!obj.sets)))return fail('Kiểm tra cấu hình.');
   }
   await saveRecord('report_ui',user.id,key,{value});
   return Response.json({ok:true});
  }
  if(action==='bootstrap'||action==='list'){
   const last=await pool.query(`select scope,(extract(epoch from updated_at)*1000000)::bigint::text as version,data->>'since' as since,data->>'until' as until,data->>'name' as name from public.ops_records where kind='report_latest' and ref=$1 and ($2 or scope=any($3)) order by updated_at desc`,[user.id,admin,all]);
   const prefs=await pool.query("select data from public.ops_records where kind='report_prefs' and scope=$1 and ref='current'",[user.id]);
   const cached=Array.from(new Set([...last.rows.map(r=>r.scope),...all])).map(id=>({id,name:last.rows.find(r=>r.scope===id)?.name||id}));
   const directory=action==='list'?await listAccounts(all,admin):{accounts:cached,partial:false};
   const settings=action==='bootstrap'?await pool.query("select ref,data->>'value' as value from public.ops_records where kind='report_ui' and scope=$1",[user.id]):{rows:[]};
   return Response.json({settings:Object.fromEntries(settings.rows.map(r=>[r.ref,r.value])),admin,uid:user.id,...directory,last:last.rows,prefs:prefs.rows[0]?.data,salesReady:admin&&(process.env.ADS_SALES_SECRET?.length??0)>=32});
  }
  if(account&&(!validId(account)||(!admin&&!all.includes(account))))return fail('Kiểm tra tài khoản.');
  const accounts=account?[account]:all;
  if(!validInsightRequest('ad',since,until))return fail('Kiểm tra khoảng ngày, tối đa 366 ngày.');
  const ref=since+'_'+until;
  if(action==='history'){
   const range=historyWindow();
   if(owner!==user.id||since<range.since||until>range.until||!Array.isArray(selected)||!selected.length||selected.length>100||!selected.every(id=>validId(id)&&(admin||all.includes(id))))return fail('Chọn tài khoản và kỳ trong 61 ngày gần nhất.');
   const saved=await pool.query(`select scope||':'||right(ref,10) as key,
    case when (data->>'started')=($5::jsonb->>(scope||':'||right(ref,10))) then null else data end as day
    from public.ops_records where kind='report_day' and scope=any($1) and ref between $2||':'||$3 and $2||':'||$4`,
    [selected,user.id,since,until,JSON.stringify(known||{})]);
   return Response.json({days:Object.fromEntries(saved.rows.map(r=>[r.key,r.day]))});
  }
  if(action==='restoreBatch'){
   if(!Array.isArray(selected)||!selected.length||selected.length>100||!selected.every(id=>validId(id)&&(admin||all.includes(id))))return fail('Kiểm tra quyền tài khoản.');
   const snapshots=await pool.query(`with versions as (
    select scope,data,(extract(epoch from updated_at)*1000000)::bigint::text as version
    from public.ops_records where kind='report_latest' and ref=$1 and scope=any($2)
    and data->>'since'=$3 and data->>'until'=$4)
    select scope,version,(select max(d.updated_at)::text from public.ops_records d where d.kind='delivery_state' and d.scope=versions.scope) as stamp,case when version=($5::jsonb->>scope) then null else data end as report,
    ($6::boolean or exists(select 1 from public.meta_ad_account_grants g where g.user_id::text=$1 and g.account_id=versions.scope and g.can_manage)) as manage
    from versions`,[user.id,selected,since,until,JSON.stringify(known||{}),admin]);
   const checkStates=snapshots.rows.filter(r=>r.report||r.stamp!==deliveryKnown?.[r.scope]).map(r=>r.scope);
   const extra=await pool.query(`select kind,scope,ref,data from public.ops_records where scope=any($1) and
    ((kind='decision' and ref like $2 and data->>'user'=$5) or (kind='sale' and ref between $3 and $4) or kind in ('schedule','market') or
    (kind='delivery_state' and scope=any($6) and updated_at >= (select (data->>'started')::timestamptz from public.ops_records r where r.kind='report_latest' and r.scope=ops_records.scope and r.ref=$5) - interval '5 minutes'))`,[selected,ref+':%',since,until+'~',user.id,checkStates]);
   return Response.json({parts:Object.fromEntries(snapshots.rows.map(r=>{
    const records=extra.rows.filter(x=>x.scope===r.scope&&(x.kind!=='decision'||x.data.user===user.id));
    return [r.scope,{stamp:r.stamp,version:r.version,report:r.report,canManage:r.manage,records:records.filter(x=>x.kind!=='delivery_state'),states:Object.fromEntries(records.filter(x=>x.kind==='delivery_state').map(x=>[x.ref,x.data]))}]
   }))});
  }
  if(action==='preferences'){
   if(!Array.isArray(selected)||!selected.length||!selected.every(id=>validId(id)&&(admin||all.includes(id))))return fail('Kiểm tra danh sách.');
   await pool.query(`insert into public.ops_records(kind,scope,ref,data) values('report_prefs',$1,'current',$2)
    on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=clock_timestamp()
    where coalesce(ops_records.data->>'revision','') <= excluded.data->>'revision'`,[user.id,JSON.stringify({selected,since,until,revision:typeof revision==='string'&&revision<=started?revision:started})]);
   return Response.json({ok:true});
  }
  if(action==='refreshMedia'&&account&&typeof revision==='string'){
   const saved=await pool.query("select jsonb_build_object('since',data->'since','until',data->'until','started',data->'started','lines',data->'lines') as data from public.ops_records where kind='report_latest' and scope=$1 and ref=$2 and data->>'started'=$3",[account,user.id,revision]);
   const current=saved.rows[0]?.data;
   if(!current||current.since!==since||current.until!==until)return fail('Báo cáo đã thay đổi. Tải lại trang.');
   const lines:Row[]=current.lines;
   const raw:Raw[]=lines.filter(r=>r.account===account&&(!r.mediaType||!freshImage(r.thumbnail))).map(r=>({ad_id:r.id,adset_id:r.setId,campaign_id:r.campaignId}));
   if(!raw.length)return Response.json({lines,checked:0,updated:0});
   await enrich(raw,account,true);
   const media=new Map(raw.map(r=>[r.ad_id,r]));
   let updated=0;
   const next=lines.map(row=>{
    const m=media.get(row.id);
    if(!m||!validId(m.creativeId)||row.creativeId&&row.creativeId!==m.creativeId)return row;
    const patch={creativeId:m.creativeId,mediaType:String(m.mediaType||row.mediaType||''),thumbnail:freshImage(m.thumbnail)||row.thumbnail||'',videoId:String(m.videoId||row.videoId||''),postId:String(m.postId||row.postId||'')};
    if(Object.entries(patch).every(([k,v])=>v===(row[k as keyof Row]||'')))return row;
    updated++;return {...row,...patch};
   });
   let version;
   if(updated){
    const write=await pool.query("update public.ops_records set updated_at=clock_timestamp(),data=jsonb_set(data,'{lines}',$4::jsonb) where kind='report_latest' and scope=$1 and ref=$2 and data->>'started'=$3 returning (extract(epoch from updated_at)*1000000)::bigint::text as version",[account,user.id,revision,JSON.stringify(next)]);
    version=write.rows[0]?.version;
    if(!write.rowCount)return fail('Báo cáo đã thay đổi. Tải lại trang.');
   }
   return Response.json({version,lines:next,checked:raw.length,updated});
  }
  if(action==='dailySeries'&&account&&typeof revision==='string'){
   const cached=await pool.query("select jsonb_build_object('since',data->'since','until',data->'until','started',data->'started','lines',data->'lines') as data from public.ops_records where kind='report_latest' and scope=$1 and ref=$2 and data->>'started'=$3",[account,user.id,revision]);
   const base=cached.rows[0]?.data;
   if(!base||base.since!==since||base.until!==until)return fail('Bản báo cáo đã thay đổi.');
   const daily=await dailyReport(account,since,until,base.lines);
   if(req.signal.aborted)return fail('Đã hủy.');
   const archive=splitHistory({...base,daily});
   const dailyWrite=await pool.query(`with saved as (
    update public.ops_records set updated_at=clock_timestamp(),data=jsonb_set(data,'{daily}',$4::jsonb)
    where kind='report_latest' and scope=$1 and ref=$2 and data->>'started'=$3
    returning (extract(epoch from updated_at)*1000000)::bigint::text as version
   ), archived as (
    insert into public.ops_records(kind,scope,ref,data)
    select 'report_day',$1,$2||':'||key,value from saved cross join jsonb_each($5::jsonb) order by key
    on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=clock_timestamp()
    where ops_records.data->>'started'<excluded.data->>'started'
   ) select version from saved`,[account,user.id,revision,JSON.stringify(daily),JSON.stringify(archive)]);
   if(!dailyWrite.rowCount)return fail('Bản lưu đã thay đổi.');
   return Response.json({daily,version:dailyWrite.rows[0].version});
  }
  if(action==='read'||action==='restore'){
   if(!account)return fail('Chọn tài khoản.');
   let current;
   if(action==='restore'){
    const saved=await pool.query("select data from public.ops_records where kind='report_latest' and scope=$1 and ref=$2",[account,user.id]);
    current=saved.rows[0]?.data;
    if(!current||current.since!==since||current.until!==until)return Response.json({missing:true});
   }else{
    const report=await liveReport(account,since,until);
    const daily=null;
    current={...report,since,until,daily,name:report.lines[0]?.accountName||account,started};
   }
   const offset=Date.parse(until)-Date.parse(since)+86400000;
   const back=(s:string)=>new Date(Date.parse(s)-offset).toISOString().slice(0,10);
   const previousRef=back(since)+'_'+back(until);

   const records=await pool.query("select kind,scope,ref,data from public.ops_records where scope=any($1) and ((kind='decision' and ref like $2 and data->>'user'=$5) or (kind='sale' and ref between $3 and $4) or kind in ('schedule','market'))",[accounts,ref+':%',since,until+'~',user.id]);
   if(action==='read'){
    if(req.signal.aborted)return fail('Đã hủy.');
    const write=await pool.query(`insert into public.ops_records(kind,scope,ref,data) values('report_latest',$1,$2,$3)
     on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()
     where ops_records.data->>'started' < excluded.data->>'started' returning (extract(epoch from updated_at)*1000000)::bigint::text as version`,[account,user.id,JSON.stringify(current)]);
    if(!write.rowCount)return fail('Bản mới hơn đã được lưu.');
    current.version=write.rows[0].version;
   }
   const canManage=(admin||(await pool.query('select can_manage from public.meta_ad_account_grants where account_id=$1 and user_id=$2',[account,user.id])).rows[0]?.can_manage===true);
   const keys=(current.lines as Row[]).flatMap(r=>[r.campaignId,r.setId,r.id].map((id,i)=>account+':'+i+':'+id));
   const states=await pool.query("select ref,data from public.ops_records where kind='delivery_state' and scope=$1 and ref=any($2)",[account,keys]);
   return Response.json({...current,deliveryStates:Object.fromEntries(states.rows.map(s=>[s.ref,s.data])),canManage,previousRef,records:records.rows.filter(r=>r.kind!=='decision'||r.data.user===user.id),accounts});
  }
  if(action==='metric'&&admin&&validMap(mapping)&&extraGoals.some(x=>x===mapping.objective)){
   const {target,minSpend,minResults}=mapping;
   if(![target,minSpend,minResults].every(v=>Number.isFinite(v)&&v>=0&&v<=1e12)||!target)return fail('Kiểm tra KPI.');
   await saveRecord('metric',mapping.product,mapping.objective,{target,minSpend,minResults,warningMarginPct:null});
   return Response.json({ok:true});
  }
  if(!account)return fail('Chọn một tài khoản.');
  if(action==='compare')return Response.json(await liveReport(account,since,until));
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
 }catch{return fail('Không tải được dữ liệu. Kiểm tra quyền Meta, tài khoản và khoảng ngày.')}
}
