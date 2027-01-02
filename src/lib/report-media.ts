import type {Row} from './meta-report';
export function mediaUrl(value:unknown){
 if(typeof value!=='string')return '';
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.searchParams.has('access_token')||!/(^|\.)(fbcdn\.net|cdninstagram\.com|fbsbx\.com)$/i.test(u.hostname))return '';
  return u.href;
 }catch{return ''}
}
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==='object'?v as Obj:{};
export function creativeMedia(input:unknown){
 const c=obj(input),story=obj(c.object_story_spec),link=obj(story.link_data),video=obj(story.video_data),photo=obj(story.photo_data),feed=obj(c.asset_feed_spec);
 const videos=Array.isArray(feed.videos)?feed.videos:[],images=Array.isArray(feed.images)?feed.images:[];
 const id=String(c.video_id||video.video_id||obj(videos[0]).video_id||'');
 const videoId=/^\d{1,30}$/.test(id)?id:'';
 const image=[c.image_url,photo.url,link.picture,video.image_url].map(mediaUrl).find(Boolean)||'';
 const thumbnail=mediaUrl(c.thumbnail_url)||image;
 const mediaType=Array.isArray(link.child_attachments)&&link.child_attachments.length||videos.length&&images.length?'Hỗn hợp':videoId||c.object_type==='VIDEO'?'Video':image||c.image_hash||images.length||photo.image_hash||link.image_hash||c.object_type==='PHOTO'?'Ảnh':'';
 const text=[c.body,video.message,link.message,photo.caption].find(x=>typeof x==='string') as string|undefined;
 return {videoId,thumbnail,image,mediaType,text:text||''};
}
export function formatOf(r:Row){
 return r.mediaType||(r.videoId||(r.views??0)>0||(r.thruplay??0)>0?'Video':'Chưa rõ');
}
export function objectiveOf(r:Row){
 if(r.conflict||r.objective==='Nhiều loại')return 'Chưa rõ';
 if(['Hội thoại','Phản hồi đầu tiên'].includes(r.objective)||r.opt==='CONVERSATIONS'||r.opt==='REPLIES')return 'Tin nhắn';
 if(['Đăng ký','Mua hàng','Thêm vào giỏ'].includes(r.objective)||['OFFSITE_CONVERSIONS','CONVERSIONS','VALUE'].includes(r.opt))return 'Chuyển đổi';
 if(['Nhấp liên kết','Xem trang đích'].includes(r.objective))return 'Lưu lượng';
 if(['Tiếp cận','Hiển thị','estimated_ad_recallers','Ghi nhớ ước tính'].includes(r.objective)||r.indicator==='estimated_ad_recallers'||r.opt==='AD_RECALL_LIFT')return 'Nhận biết';
 if(['ThruPlay','Xem 3 giây'].includes(r.objective))return 'Lượt xem video';
 return ({'Tương tác bài viết':'Tương tác','Khách tiềm năng':'Khách tiềm năng'} as Record<string,string>)[r.objective]||'Chưa rõ';
}
export function allocation(rows:Row[],by:(r:Row)=>string){
 const sums=new Map<string,number>();let total=0,missing=0;
 for(const r of rows){
  if(r.spend==null||!Number.isFinite(r.spend)||r.spend<0){missing++;continue}
  const label=by(r);sums.set(label,(sums.get(label)||0)+r.spend);total+=r.spend;
 }
 return {total,missing,parts:Array.from(sums,([label,value])=>({label,value,percent:total?100*value/total:0})).sort((a,b)=>b.value-a.value)};
}

import {groupRows} from './report-tree';
export function goalResults(rows:Row[],label:string){
 const buckets=new Map<string,Row[]>();
 for(const r of rows){
  if(objectiveOf(r)!==label||r.spend==null||r.spend<0)continue;
  const key=JSON.stringify([r.objective,r.indicator,r.currency,...(r.objective==='Tiếp cận'?[r.account,r.campaignId||r.id]:[])]);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key)!.push(r);
 }
 return Array.from(buckets,([key,items])=>{
  const first=items[0],reach=first.objective==='Tiếp cận';
  const spend=items.reduce((n,r)=>n+r.spend!,0);
  let count=0,known=false,partial=false;
  if(label!=='Chưa rõ')for(const group of groupRows(items,0)){
   if(group.objective===first.objective&&group.results!=null){
    count+=group.results;known=true;partial ||= group.partial;
   }else if(!reach&&first.objective!=='Ghi nhớ ước tính'&&first.objective!=='estimated_ad_recallers'){
    for(const r of group.items){
     if(r.results!=null){count+=r.results;known=true}
     else if(r.spend)partial=true;
    }
   }
  }
  const results=known?count:null;
  const title=label==='Chưa rõ'?'':reach?'Tiếp cận · '+(first.campaign||first.campaignId):first.objective;
  return {key,title,spend,results,cost:results?spend/results:null,partial:known&&partial};
 }).sort((a,b)=>b.spend-a.spend);
}

export function goalSummary(rows:Row[],label:string){
 const groups=goalResults(rows,label).filter(g=>g.spend>0||Number(g.results)>0);
 if(groups.length!==1)return {results:null,cost:null,partial:false,title:'Không thể cộng các loại kết quả khác nhau hoặc lượt tiếp cận nhiều chiến dịch.'};
 const g=groups[0];
 return {...g,title:g.partial?'Một số bài thiếu kết quả. Giá tạm tính theo số đã ghi nhận.':g.results==null?'Chưa đủ dữ liệu':g.title};
}


// Keep one allocation row while pricing only the spend of each comparable event.
export function allocationMetrics(rows:Row[],label:string){
 const buckets=new Map<string,Row[]>();
 for(const row of rows){
  if(objectiveOf(row)!==label||row.spend==null||row.spend<0)continue;
  const key=JSON.stringify([row.objective,row.indicator,row.currency]);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key)!.push(row);
 }
 return [...buckets].flatMap(([key,items])=>{
  const groups=goalResults(items,label).filter(g=>g.spend>0||Number(g.results)>0);
  if(!groups.length)return [];
  const first=items[0],reach=first.objective==='Tiếp cận';
  const spend=groups.reduce((n,g)=>n+g.spend,0);
  const results=groups.every(g=>g.results!==null)?groups.reduce((n,g)=>n+g.results!,0):null;
  const partial=groups.some(g=>g.partial);
  const needsPeriod=items.some(r=>r.needsPeriod);
  const combined=reach&&groups.length>1&&!needsPeriod;
  const name=label==='Chưa rõ'?'Chưa xác định':first.objective==='estimated_ad_recallers'?'Ghi nhớ ước tính':combined?'Tiếp cận theo chiến dịch':first.objective||'Thiếu sự kiện';
  const hint=combined?'Cộng tiếp cận cấp chiến dịch, có thể trùng người giữa các chiến dịch.':partial?'Một số bài thiếu số liệu. Giá tạm tính theo kết quả đã ghi nhận.':results===null?'Chưa đủ số liệu để tính kết quả.':'';
  return [{key,name,needsPeriod,results,spend,cost:results?spend/results:null,partial,combined,hint,indicator:first.indicator}];
 }).sort((a,b)=>b.spend-a.spend);
}
