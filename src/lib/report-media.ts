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
 if(['Tiếp cận','Hiển thị'].includes(r.objective))return 'Nhận biết';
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
