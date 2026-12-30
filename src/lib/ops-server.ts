import {enrich,resolveMedia} from './ops-enrich';
import {pool} from '@/db';
import {graphAds,validId} from './meta-ad-management';
import {cleanInsightRows,validInsightRequest,INSIGHT_FIELDS} from './meta-insights';
import {analyze,type Rules,type Raw} from './ops-analysis';
export async function saveRecord(kind:string,scope:string,ref:string,data:object){
 await pool.query('insert into public.ops_records(kind,scope,ref,data) values($1,$2,$3,$4) on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()',[kind,scope,ref,JSON.stringify(data)]);
}
export async function fetchPeriod(account:string,since:string,until:string,dimension=''){
 if(!validId(account)||!validInsightRequest('ad',since,until))throw Error();
 const rows:Raw[]=[],seen=new Set<string>();
 let after='';
 for(let i=0;i<20;i++){
  const args:Record<string,string>={fields:dimension?'account_id,account_currency,spend,impressions,inline_link_clicks,date_start,date_stop':INSIGHT_FIELDS+',objective,video_p25_watched_actions,video_p50_watched_actions,video_p75_watched_actions,video_p95_watched_actions',level:dimension?'account':'ad',time_range:JSON.stringify({since,until}),limit:'100'};
  if(dimension==='daily')args.time_increment='1';
  else if(dimension)args.breakdowns=dimension;
  if(after)args.after=after;
  const raw=await graphAds(process.env.META_READ_ACCESS_TOKEN||'',process.env.META_GRAPH_API_VERSION||'v24.0','act_'+account+'/insights',args);
  const page=cleanInsightRows(raw);
  if(!Array.isArray(raw.data)||page.rows.length!==raw.data.length)throw Error();
  for(const r of page.rows){
   if(r.account_id!==account||(dimension==='daily'?typeof r.date_start!=='string'||r.date_start<since||r.date_start>until||r.date_start!==r.date_stop:r.date_start!==since||r.date_stop!==until))throw Error();
   if(!dimension){if(!validId(r.ad_id)||seen.has(r.ad_id))throw Error();seen.add(r.ad_id)}
   rows.push(r);
  }
  if(!page.more){
   if(!dimension)await enrich(rows,account);
   if(!dimension)await saveRecord('snapshot',account,since+'_'+until,{rows,since,until});
   return rows;
  }
  if(!page.nextCursor||page.nextCursor===after)break;
  after=page.nextCursor;
 }
 throw Error('partial');
}
export async function readOps(accounts:string[],period:string){
 const data=await pool.query(`select distinct on (scope) scope,ref,data,updated_at from (
 select scope,ref,data,updated_at from public.ops_records where kind='snapshot' and scope=any($1)
 union all select account_id,since_date::text||'_'||until_date::text,jsonb_build_object('rows',rows),finished_at from public.meta_evaluation_runs where status='complete' and account_id=any($1)
 ) as s where ref=$2 order by scope,updated_at desc`,[accounts,period]);
 const rules:Rules=Object.create(null);
 for(const r of (await pool.query('select * from public.meta_evaluation_product_rules')).rows){
  rules[r.product]??={};
  rules[r.product][r.objective as keyof Rules[string]]={target:+r.target,minSpend:r.min_spend===null?null:+r.min_spend,minResults:r.min_results===null?null:+r.min_results,warningMarginPct:r.warning_margin_pct===null?null:+r.warning_margin_pct};
 }
 for(const entry of (await pool.query("select scope,ref,data from public.ops_records where kind='metric'")).rows){
  rules[entry.scope]??={};rules[entry.scope][entry.ref as keyof Rules[string]]=entry.data;
 }
 const maps=await pool.query("select scope,ref,data from public.ops_records where kind='map' and scope=any($1)",[accounts]);
 const lookup=new Map(maps.rows.map(m=>[m.scope+':'+m.ref,m.data]));
 const media=await pool.query("select scope,ref,data from public.ops_records where kind='code' and scope=any($1)",[accounts]);
 const library=await pool.query(`select replace(m.ad_account_meta_id,'act_','') account,m.meta_video_id id,min(c.creative_code) code from public.meta_media_cache m join public.creatives c on c.id=m.creative_id where replace(m.ad_account_meta_id,'act_','')=any($1) group by 1,2 having count(distinct c.creative_code)=1`,[accounts]);
 const postIds=data.rows.flatMap(s=>(s.data.rows as Raw[]).map(r=>r.postId).filter(Boolean));
 const posts=await pool.query("select p.effective_object_story_id id,c.creative_code code from public.meta_posts p join public.creatives c on c.id=p.creative_id where p.effective_object_story_id=any($1)",[postIds]);
 const lines=data.rows.flatMap(s=>{
  const resolved=resolveMedia(s.data.rows,new Map(library.rows.filter(x=>x.account===s.scope).map(x=>[x.id,x.code])),new Map(posts.rows.map(x=>[x.id,x.code])),new Map(media.rows.filter(x=>x.scope===s.scope).map(m=>[m.ref,m.data.code])));
  return resolved.map(r=>({...analyze(r,rules,lookup.get(s.scope+':'+r.campaign_id)),account:String(s.scope)}));
 });
 const videos=await pool.query("select creative_code,drive_file_id from public.creatives where media_type='video' and creative_code=any($1)",[Array.from(new Set(lines.map(r=>r.code).filter(Boolean)))]);
 const files=new Map(videos.rows.map(v=>[v.creative_code,v.drive_file_id]));
 return {lines:lines.map(r=>({...r,file:files.get(r.code)})),rules,products:Object.keys(rules),loaded:data.rows.map(s=>({account:s.scope,time:s.updated_at}))};
}
