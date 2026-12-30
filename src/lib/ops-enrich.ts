import {graphAds,validId} from './meta-ad-management';
import type {Raw} from './ops-analysis';
const record=(value:unknown):Raw=>value&&typeof value==='object'?value as Raw:{};
export async function enrich(rows:Raw[],account:string){
 const ads=new Map(rows.filter(r=>validId(r.ad_id)).map(r=>[String(r.ad_id),r]));
 const ids=[...ads.keys()];
 const start=Date.now();
 for(let i=0;i<ids.length&&Date.now()-start<15000;i+=100){
  try{
   const response=await graphAds(process.env.META_READ_ACCESS_TOKEN||'',process.env.META_GRAPH_API_VERSION||'v24.0','act_'+account+'/ads',{
    fields:'id,account_id,campaign_id,adset_id,status,effective_status,campaign{status,effective_status,start_time},adset{effective_status,optimization_goal,promoted_object,destination_type},creative{id,video_id,effective_object_story_id,object_story_spec}',
    filtering:JSON.stringify([{field:'ad.id',operator:'IN',value:ids.slice(i,i+100)}]),limit:'100'
   });
   if(!Array.isArray(response.data))break;
   for(const item of response.data){
    const row=ads.get(item.id);
    if(!row||item.account_id!==account||item.campaign_id!==row.campaign_id||item.adset_id!==row.adset_id)continue;
    const creative=record(item.creative),set=record(item.adset);
    const video=creative.video_id||record(record(creative.object_story_spec).video_data).video_id;
    if(validId(video))row.videoId=video;
    if(validId(creative.id))row.creativeId=creative.id;
    if(typeof creative.effective_object_story_id==='string'&&/^\d+_\d+$/.test(creative.effective_object_story_id))row.postId=creative.effective_object_story_id;
    if(!row.optimization_goal&&typeof set.optimization_goal==='string')row.optimization_goal=set.optimization_goal;
    const camp=record(item.campaign);
    row.adStatus=item.status;row.adDelivery=item.effective_status;row.setDelivery=set.effective_status;
    row.delivery=camp.effective_status;row.configured=camp.status;row.campStart=camp.start_time;row.destination=set.destination_type;
    const custom=record(set.promoted_object).custom_event_type;
    if(typeof custom==='string')row.custom_event_type=custom;
   }
  }catch{break}
 }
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
