import {readCreative,loadCache,saveCache,sameCreative,freshImage,type Media} from './creative-cache';
import {graphAds,validId,MetaAdsError} from './meta-ad-management';
import type {Raw} from './ops-analysis';
const record=(value:unknown):Raw=>value&&typeof value==='object'?value as Raw:{};
const base='id,account_id,campaign_id,adset_id,status,effective_status,campaign{status,effective_status,start_time},adset{status,effective_status,optimization_goal,promoted_object,destination_type}';
const light='creative{id,video_id,effective_object_story_id,thumbnail_url}';
const full='creative{id,video_id,effective_object_story_id,object_story_spec,thumbnail_url,image_hash,object_type,asset_feed_spec}';
async function batch(account:string,ids:string[],fields:string){
 const request=(fields:string)=>graphAds(process.env.META_READ_ACCESS_TOKEN||'',process.env.META_GRAPH_API_VERSION||'v24.0','act_'+account+'/ads',{fields,filtering:JSON.stringify([{field:'ad.id',operator:'IN',value:ids}]),limit:'100'});
 const response=await request(fields).catch(error=>{
  if(!(error instanceof MetaAdsError)||error.code!==100)throw error;
  return request(base+',creative{id,video_id,effective_object_story_id,object_story_spec}');
 });
 return Array.isArray(response.data)?response.data:[];
}
export async function enrich(rows:Raw[],account:string,force=false){
 const ads=new Map(rows.filter(r=>validId(r.ad_id)).map(r=>[String(r.ad_id),r]));
 const ids=[...ads.keys()],start=Date.now(),writes:Media[]=[];
 const known=new Map<string,Media>();
 const missing=new Map<string,string>();
 const bindings=new Map<string,Raw[]>();
 const valid=(item:Raw)=>{
  const row=ads.get(String(item.id));
  return row&&item.account_id===account&&validId(item.id)&&item.campaign_id===row.campaign_id&&item.adset_id===row.adset_id?row:undefined;
 };
 // Always read current ownership, delivery and creative IDs. Never cache performance or status.
 for(let i=0;i<ids.length&&Date.now()-start<15000;i+=100){
  const chunk=ids.slice(i,i+100);
  try{
   const first=await batch(account,chunk,base+','+(force?full:light));
   const keys=first.filter(valid).map(x=>record(x.creative).id).filter(validId);
   const cached=await loadCache(account,keys).catch(()=>new Map<string,Media>());

   for(const item of first){
    const row=valid(item);if(!row)continue;
    const creative=record(item.creative),set=record(item.adset);
    if(!row.optimization_goal&&typeof set.optimization_goal==='string')row.optimization_goal=set.optimization_goal;
    const camp=record(item.campaign);
    row.adStatus=item.status;row.adDelivery=item.effective_status;row.setStatus=set.status;row.setDelivery=set.effective_status;
    row.delivery=camp.effective_status;row.configured=camp.status;row.campStart=camp.start_time;row.destination=set.destination_type;
    const custom=record(set.promoted_object).custom_event_type;
    if(typeof custom==='string')row.custom_event_type=custom;
    const current=readCreative(creative),id=current.creativeId;
    const saved=cached.get(id)||known.get(id);
    const reused=sameCreative(saved,current)&&saved;
    const resolved=force&&current.mediaType?current:reused?{...reused,thumbnail:freshImage(current.thumbnail)||freshImage(reused.thumbnail)}:current;
    Object.assign(row,resolved);
    if(id&&resolved.mediaType&&(force||reused)){known.set(id,resolved);writes.push(resolved)}
    if(!force&&id&&!reused){
     missing.set(id,item.id);
     if(!bindings.has(id))bindings.set(id,[]);
     bindings.get(id)!.push(row);
    }
   }
  }catch{continue}
 }
 // Pool misses across the entire account so a few new ads only cost one detail request.
 const pending=[...missing.values()];
 for(let i=0;i<pending.length&&Date.now()-start<30000;i+=100){
  try{
   const extra=await batch(account,pending.slice(i,i+100),'id,account_id,campaign_id,adset_id,'+full);
   for(const item of extra){
    const row=valid(item),m=readCreative(record(item.creative));
    if(!row||!m.creativeId||row.creativeId!==m.creativeId||missing.get(m.creativeId)!==item.id||!m.mediaType)continue;
    writes.push(m);
    for(const target of bindings.get(m.creativeId)||[])Object.assign(target,m);
   }
  }catch{continue}
 }
 await saveCache(account,writes,new Date(start).toISOString()).catch(()=>console.warn('Creative cache unavailable'));
 return rows;
}
export function resolveMedia(rows:Raw[],videos:Map<string,string>,posts:Map<string,string>,manual:Map<string,string>):Raw[]{
 const links=new Map<string,Set<string>>();
 for(const r of rows){
  const code=manual.get(String(r.ad_id))||videos.get(String(r.videoId))||posts.get(String(r.postId));
  if(code&&validId(r.creativeId)){
   const set=links.get(r.creativeId)||new Set<string>();set.add(code);links.set(r.creativeId,set);
  }
 }
 return rows.map(r=>{
  const set=links.get(String(r.creativeId));
  const mediaCode=manual.get(String(r.ad_id))||videos.get(String(r.videoId))||(set?.size===1?[...set][0]:undefined)||posts.get(String(r.postId));
  return {...r,mediaCode};
 });
}
