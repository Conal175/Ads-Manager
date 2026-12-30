import {mediaUrl,creativeMedia} from './report-media';
import {validId} from './meta-ad-management';
import type {Raw} from './ops-analysis';

export type Media={creativeId:string;mediaType:string;videoId:string;postId:string;thumbnail:string};
export function readCreative(c:Raw):Media{
 const {videoId,mediaType,thumbnail}=creativeMedia(c);
 const postId=String(c.effective_object_story_id||'');
 return {creativeId:validId(c.id)?c.id:'',mediaType,videoId,thumbnail,postId:/^\d+_\d+$/.test(postId)?postId:''};
}
export function freshImage(input:unknown){
 const url=mediaUrl(input);
 if(!url)return '';
 const expiry=new URL(url).searchParams.get('oe');
 return expiry&&parseInt(expiry,16)*1000<Date.now()+300000?'':url;
}
export function sameCreative(saved:Media|undefined,current:Media){
 return saved&&current.creativeId===saved.creativeId&&(!current.postId||current.postId===saved.postId)&&(!current.videoId||current.videoId===saved.videoId);
}
export async function loadCache(account:string,ids:string[]){
 const map=new Map<string,Media>();
 if(!ids.length)return map;
 const {pool}=await import('@/db');
 const result=await pool.query(`select ref,data from public.ops_records where kind='creative_media' and scope=$1 and ref=any($2) and updated_at>now()-interval '90 days'`,[account,ids]);
 for(const {ref,data} of result.rows)if(data.creativeId===ref&&data.mediaType)map.set(ref,data);
 return map;
}
export async function saveCache(account:string,values:Media[],started:string){
 const entries=[...new Map(values.filter(m=>m.mediaType&&validId(m.creativeId)).map(m=>[m.creativeId,m])).values()];
 if(!entries.length)return;
 const {pool}=await import('@/db');
 await pool.query(`insert into public.ops_records(kind,scope,ref,data,updated_at)
 select 'creative_media',$1,v->>'creativeId',v,$3::timestamptz from jsonb_array_elements($2::jsonb) v order by v->>'creativeId'
 on conflict(kind,scope,ref) do update set data=excluded.data,updated_at=excluded.updated_at
 where ops_records.updated_at<=excluded.updated_at and (ops_records.data is distinct from excluded.data or ops_records.updated_at<now()-interval '7 days')`,[account,JSON.stringify(entries),started]);
}
