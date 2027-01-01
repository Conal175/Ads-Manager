import {enrich,resolveMedia} from './ops-enrich';
import {pool} from '@/db';
import {MetaAdsError,graphAds,validId} from './meta-ad-management';
import {cleanInsightRows,validInsightRequest,INSIGHT_FIELDS} from './meta-insights';
import {normalizeResult,reportLine,type Row} from './meta-report';
import {type Raw} from './ops-analysis';
export async function saveRecord(kind:string,scope:string,ref:string,data:object){
 await pool.query('insert into public.ops_records(kind,scope,ref,data) values($1,$2,$3,$4) on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=now()',[kind,scope,ref,JSON.stringify(data)]);
}
export async function fetchPeriod(account:string,since:string,until:string,dimension='',level:'ad'|'adset'|'campaign'='ad'){
 if(!validId(account)||!validInsightRequest('ad',since,until))throw Error();
 const rows:Raw[]=[],seen=new Set<string>();
 let after='',native=true;
 const pageSize=dimension==='series'?300:100;
 for(let i=0;i<(dimension==='series'?100:20);i++){
  const args:Record<string,string>={fields:dimension?'account_id,account_currency,spend,impressions,inline_link_clicks,date_start,date_stop':INSIGHT_FIELDS+',action_values,objective,optimization_goal,video_thruplay_watched_actions,video_p25_watched_actions,video_p50_watched_actions,video_p75_watched_actions,video_p95_watched_actions',level:dimension?'account':level,time_range:JSON.stringify({since,until}),limit:String(pageSize)};
  if(level!=='ad')args.fields='account_id,account_currency,campaign_id,spend,reach,date_start,date_stop'+(level==='adset'?',adset_id':'');
  if(dimension==='series'){
   args.time_increment='1';args.level='ad';args.use_unified_attribution_setting='true';
   args.fields='account_id,ad_id,account_currency,date_start,date_stop,spend,impressions,inline_link_clicks,actions,results';
  }else if(dimension==='daily')args.time_increment='1';
  else if(dimension)args.breakdowns=dimension;
  if(after)args.after=after;
  const read=()=>graphAds(process.env.META_READ_ACCESS_TOKEN||'',process.env.META_GRAPH_API_VERSION||'v24.0','act_'+account+'/insights',args);
  if(!native&&dimension==='series')args.fields=args.fields.replace(',results','');
  const base=args.fields;
  if(!dimension){
   args.use_unified_attribution_setting='true';
   if(native)args.fields+=',results';
  }
  let raw;
  try{raw=await read()}catch(error){
   if(level!=='ad'||(dimension&&dimension!=='series')||i||!(error instanceof MetaAdsError)||error.code!==100)throw error;
   native=false;args.fields=base.replace(',results','');raw=await read();
  }
  const page=cleanInsightRows(raw,pageSize);
  if(!Array.isArray(raw.data)||page.rows.length!==raw.data.length)throw Error();
  for(const r of page.rows){
   if(r.account_id!==account||(dimension==='daily'||dimension==='series'?typeof r.date_start!=='string'||r.date_start<since||r.date_start>until||r.date_start!==r.date_stop:r.date_start!==since||r.date_stop!==until))throw Error();
   if(!dimension){const id=r[level+'_id'];if(!validId(id)||seen.has(id))throw Error();seen.add(id)}
   rows.push(r);
  }
  if(!page.more){
   if(!dimension&&level==='ad')await enrich(rows,account);

   return rows;
  }
  if(!page.nextCursor||page.nextCursor===after)break;
  after=page.nextCursor;
 }
 throw Error('partial');
}
export async function liveReport(account:string,since:string,until:string){
 const accounts=[account];
 const data={rows:[{scope:account,data:{rows:await fetchPeriod(account,since,until)},updated_at:new Date().toISOString()}]};
 const raw=data.rows[0].data.rows as Raw[];
 const ids=(key:'campaign_id'|'ad_id'|'videoId'|'postId')=>[...new Set(raw.map(r=>r[key]).filter(Boolean).map(String))];
 const maps=await pool.query("select scope,ref,data from public.ops_records where kind='map' and scope=any($1) and ref=any($2)",[accounts,ids('campaign_id')]);
 const lookup=new Map(maps.rows.map(m=>[m.scope+':'+m.ref,m.data]));
 const media=await pool.query("select scope,ref,data from public.ops_records where kind='code' and scope=any($1) and ref=any($2)",[accounts,ids('ad_id')]);
 const library=await pool.query(`select replace(m.ad_account_meta_id,'act_','') account,m.meta_video_id id,min(c.creative_code) code from public.meta_media_cache m join public.creatives c on c.id=m.creative_id where replace(m.ad_account_meta_id,'act_','')=any($1) and m.meta_video_id=any($2) group by 1,2 having count(distinct c.creative_code)=1`,[accounts,ids('videoId')]);
 const postIds=ids('postId');
 const posts=await pool.query("select p.effective_object_story_id id,c.creative_code code from public.meta_posts p join public.creatives c on c.id=p.creative_id where p.effective_object_story_id=any($1)",[postIds]);
 const lines:Row[]=data.rows.flatMap(s=>{
  const resolved=resolveMedia(s.data.rows,new Map(library.rows.filter(x=>x.account===s.scope).map(x=>[x.id,x.code])),new Map(posts.rows.map(x=>[x.id,x.code])),new Map(media.rows.filter(x=>x.scope===s.scope).map(m=>[m.ref,m.data.code])));
  return resolved.map(r=>({...reportLine(r,lookup.get(s.scope+':'+r.campaign_id)?.product),account:String(s.scope)}));
 });
 // Only attach parent metrics to complete, matching sets of children.
 if(lines.length&&lines.some(r=>r.indicator||r.objective==='Tiếp cận')){
  await Promise.all((['campaign','adset'] as const).map(async level=>{
   const children=new Map<string,Row[]>();
   for(const r of lines){
    const id=level==='campaign'?r.campaignId:r.setId;
    if(!children.has(id))children.set(id,[]);
    children.get(id)!.push(r);
   }
   try{
    for(const raw of await fetchPeriod(account,since,until,'',level)){
     const list=children.get(String(raw[level+'_id']));
     if(!list?.length)continue;
     const parent=reportLine(raw);
     if(parent.spend===null||parent.results===null||!parent.indicator||list.some(x=>x.currency!==parent.currency))continue;
     const total={frequency:parent.frequency,size:list.length,spend:parent.spend,results:parent.results,objective:parent.objective};
     for(const child of list)child[level==='campaign'?'campaignTotal':'setTotal']=total;
    }
   }catch{ /* Keep conservative ad-level aggregation when parent fields are unavailable. */ }
  }));
 }
 const videos=await pool.query("select creative_code,drive_file_id from public.creatives where media_type='video' and creative_code=any($1)",[Array.from(new Set(lines.map(r=>r.code).filter(Boolean)))]);
 const files=new Map(videos.rows.map(v=>[v.creative_code,v.drive_file_id]));
 return {lines:lines.map(r=>({...r,file:files.get(r.code)})),loaded:data.rows.map(s=>({account:s.scope,time:s.updated_at}))};
}

export async function dailyReport(account:string,since:string,until:string,lines:Row[]){
 if(!lines.length)return [];
 const byId=new Map(lines.map(line=>[line.id,normalizeResult(line)]));
 const data=await fetchPeriod(account,since,until,'series');
 const seen=new Set<string>();
 for(const row of data){
  const key=row.ad_id+':'+row.date_start;
  if(!byId.has(String(row.ad_id))||seen.has(key))throw Error('Invalid daily coverage');
  seen.add(key);
 }
 if(!data.length&&lines.some(r=>r.spend))throw Error('Missing daily data');
 return data.flatMap(raw=>{
  const ad=byId.get(String(raw.ad_id));if(!ad)return [];
  const row=reportLine({...raw,optimization_goal:ad.opt,custom_event_type:ad.event});
  return [{account,id:ad.id,indicator:ad.indicator,date:String(raw.date_start),spend:row.spend,clicks:row.linkClicks,impressions:row.impressions,
   results:row.objective===ad.objective&&row.indicator===ad.indicator?row.results:null}];
 });
}

