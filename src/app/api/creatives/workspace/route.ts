import {authClient,sameOrigin} from '@/lib/auth/server';
import {resolveSession} from '@/lib/auth/identity';
import {pool} from '@/db';
import {resolveMediaLinks,validMediaIds,type MediaLink,type MediaDay,type ReportAd} from '@/lib/media-workspace';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const lifecycle=new Set(['cho_test','dang_chay','winning','bao_hoa']);
async function session(){const x=await resolveSession(await authClient());return x.authenticated&&x.user&&(x.role==='admin'||x.role==='operator')?x:null}
async function load(actor:string,admin:boolean){
 const {rows:catalog}=await pool.query('select c.id,c.creative_code as "creativeCode",p.code as "productCode",c.media_type as "mediaType" from creatives c join products p on p.id=c.product_id');
 const {rows:labels}=await pool.query("select ref,data from ops_records where kind='media_labels' and scope='shared'");
 const {rows:versions}=await pool.query("select ref,data from ops_records where kind='media_drive_version' and scope='shared'");
 const driveMeta=Object.fromEntries(versions.map(x=>[x.ref,{width:x.data.width,height:x.data.height,modifiedTime:x.data.modifiedTime,checkedAt:x.data.checkedAt}]));
 const tags=Object.fromEntries(labels.map(x=>[x.ref,Array.isArray(x.data.tags)?x.data.tags:[]]));
 if(!admin)return {admin:false,usage:[],days:[],tags,driveMeta,coverage:[]};
 // Existing visibility boundary: reports and Launcher usage for this admin's own actor only.
 const [launch,cache,posts,report,manual,history,rules]=await Promise.all([
  pool.query(`select c.id as media,replace(u.account_id,'act_','') as account,coalesce(u.video_id,'') as video,u.state,u.updated_at::text as date,
    coalesce(a.ad_id,'') as ad,coalesce(a.campaign_id,'') as campaign,coalesce(a.plan->>'campaignName','') as name,coalesce(a.plan->>'adsetName','') as grp,coalesce(a.plan->>'pageId','') as page,
    coalesce(a.plan#>>'{story,video_data,message}','') as message,coalesce(m.data->>'post','') as post,'launcher' as source,coalesce(v.data->>'driveVersion'<>u.drive_version,false) as "versionMismatch"
    from launcher_drive_uploads u join creatives c on c.drive_file_id=u.file_id
    left join meta_post_ad_requests a on a.account_id=u.account_id and a.actor_id=$1 and a.status='completed' and a.plan#>>'{story,video_data,video_id}'=u.video_id
    left join ops_records v on v.kind='media_drive_version' and v.scope='shared' and v.ref=c.id::text
    left join ops_records m on m.kind='verified_post' and m.scope=a.plan->>'pageId' and m.ref=a.ad_id where u.actor_id=$1 and u.state='ready'`,[actor]),
  pool.query(`select creative_id as media,replace(ad_account_meta_id,'act_','') account,meta_video_id video,'' ad,'' post,'' page,'' name,'' campaign,'' grp,encoding_status state,'' message,'video' source from meta_media_cache where encoding_status='ready'`),
  pool.query(`select creative_id as media,'' account,'' video,'' ad,effective_object_story_id post,page_meta_id page,page_name name,'' campaign,'' grp,'saved' state,'' message,'post' source from meta_posts`),
  pool.query(`select scope,data->>'since' since,data->>'until' until,data->'lines' lines from ops_records where kind='report_latest' and ref=$1`,[actor]),
  pool.query(`select scope account,ref ad,data->>'code' code from ops_records where kind='code' and scope in(select scope from ops_records where kind='report_latest' and ref=$1)`,[actor]),
  pool.query(`select scope account,right(ref,10) date,data->>'currency' currency,data->'rows' rows from ops_records where kind='report_day' and left(ref,length($1::text)+1)=$1||':' and right(ref,10)>=to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date-60,'YYYY-MM-DD')`,[actor]),
  pool.query("select ref,data from ops_records where kind='advice_rule' and scope=$1",[actor])
 ]);
 const ads:ReportAd[]=report.rows.flatMap(x=>Array.isArray(x.lines)?x.lines.filter((a:ReportAd)=>a.account===x.scope).map((a:ReportAd)=>({...a,since:x.since,until:x.until})):[]);
 const evidence:MediaLink[]=[...launch.rows,...cache.rows,...posts.rows];
 const usage=resolveMediaLinks(ads,catalog,evidence,manual.rows.filter(m=>typeof m.code==='string'));
 const linked=new Map(usage.filter(x=>x.ad&&x.source!=='candidate'&&x.source!=='conflict').map(x=>[x.account+':'+x.ad,x]));
 const days:MediaDay[]=history.rows.flatMap(h=>Array.isArray(h.rows)?h.rows.filter((r:MediaDay)=>r.account===h.account&&r.date===h.date&&linked.has(r.account+':'+r.id)).map((r:MediaDay)=>({...r,currency:h.currency||'',objective:r.indicator===linked.get(r.account+':'+r.id)?.indicator?linked.get(r.account+':'+r.id)?.objective:undefined})):[]);
 return {admin,usage,days,tags,driveMeta,rules:Object.fromEntries(rules.rows.map(r=>[r.ref,r.data])),snapshots:ads.filter(a=>linked.has(a.account+':'+a.id)).map(a=>({id:a.id,account:a.account,currency:a.currency,spend:a.spend,revenue:a.revenue,conflict:a.conflict,since:a.since,until:a.until,name:a.name})),periods:report.rows.map(r=>({account:r.scope,from:r.since,to:r.until})),coverage:history.rows.map(h=>({account:h.account,date:h.date})),reportedAds:ads.length};
}
export async function GET(){try{const x=await session();if(!x?.user)return json({error:'Không đủ quyền.'},403);return json(await load(x.user.id,x.role==='admin'))}catch{return json({error:'Không đọc được lịch sử Media.'},500)}}
export async function PATCH(req:Request){
 try{
  if(!await sameOrigin())return json({error:'Nguồn yêu cầu không hợp lệ.'},403);
  const x=await session();if(!x?.user)return json({error:'Không đủ quyền.'},403);
  const b=await req.json();
  if(b.action==='confirm'){
   if(x.role!=='admin'||!Number.isSafeInteger(b.media)||!/^\d+$/.test(b.account)||!/^\d+$/.test(b.ad))return json({error:'Không hợp lệ.'},400);
   const data=await load(x.user.id,true);
   if(!data.usage.some(l=>l.media===b.media&&l.account===b.account&&l.ad===b.ad&&l.source==='candidate'))return json({error:'Ứng viên đã thay đổi hoặc có xung đột. Tải lại lịch sử.'},409);
   const {rows:[item]}=await pool.query('select creative_code as code from creatives where id=$1',[b.media]);
   if(!item||!/^M\d+$/.test(item.code))return json({error:'Không tìm thấy mã Media.'},409);
   const insert=await pool.query("insert into ops_records(kind,scope,ref,data) values('code',$1,$2,$3) on conflict(kind,scope,ref) do nothing returning ref",[b.account,b.ad,JSON.stringify({code:item.code,confirmedBy:x.user.id,source:'media_workspace'})]);
   if(!insert.rowCount)return json({error:'Quảng cáo đã có liên kết. Kiểm tra ở Báo cáo.'},409);
   return json({ok:true});
  }
  if(!validMediaIds(b.ids)||b.lifecycleStatus!==undefined&&!lifecycle.has(b.lifecycleStatus)||b.hookAngle!==undefined&&(typeof b.hookAngle!=='string'||b.hookAngle.length>2000)||b.tags!==undefined&&(!Array.isArray(b.tags)||b.tags.length>12||b.tags.some((t:unknown)=>typeof t!=='string'||!t.trim()||t.length>50))||b.lifecycleStatus===undefined&&b.hookAngle===undefined&&b.tags===undefined)return json({error:'Kiểm tra lựa chọn và nội dung chỉnh sửa.'},400);
  const client=await pool.connect();
  try{
   await client.query('begin');
   const found=await client.query('select id from creatives where id=any($1::int[]) for update',[b.ids]);
   if(found.rowCount!==b.ids.length){await client.query('rollback');return json({error:'Có Media không còn tồn tại.'},409)}
   if(b.lifecycleStatus!==undefined||b.hookAngle!==undefined)await client.query('update creatives set lifecycle_status=coalesce($2,lifecycle_status),hook_angle=coalesce($3,hook_angle) where id=any($1::int[])',[b.ids,b.lifecycleStatus??null,b.hookAngle??null]);
   if(b.tags!==undefined)await client.query("insert into ops_records(kind,scope,ref,data) select 'media_labels','shared',id::text,$2::jsonb from unnest($1::int[]) id on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()",[b.ids,JSON.stringify({tags:[...new Set<string>(b.tags.map((t:string)=>t.trim()))]})]);
   await client.query('commit');return json({ok:true,count:b.ids.length});
  }catch(e){await client.query('rollback');throw e}finally{client.release()}
 }catch{return json({error:'Không lưu được thay đổi Media.'},500)}
}
