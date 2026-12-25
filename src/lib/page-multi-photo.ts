import {validateTextPost,type PublishResult,type TextPostPlan} from './page-post-publisher';
import {validatePostMedia,type PreparedMedia} from './page-post-media';
/** Conservative application limits, not Meta limits. */
export const MAX_PHOTOS=4,MAX_PHOTO_TOTAL_BYTES=3_000_000;
export function validatePhotoSet(photos:PreparedMedia[]):string|null{
 if(!Array.isArray(photos)||photos.length<2||photos.length>MAX_PHOTOS)return 'Chọn từ 2 đến 4 ảnh.';
 let size=0;for(const photo of photos){if(!photo||!['image/jpeg','image/png'].includes(photo.mimeType)||validatePostMedia(photo))return 'Chỉ hỗ trợ ảnh JPEG hoặc PNG hợp lệ.';size+=photo.bytes.length;}
 return size>MAX_PHOTO_TOTAL_BYTES?'Tổng kích thước ảnh không được vượt 3 MB.':null;
}
/** Call only after a durable reviewed request has been claimed. No retry or automatic cleanup.
 * A failed upload may leave an unpublished photo on Meta; it is not a published post.
 */
export async function publishPhotoSet(plan:TextPostPlan,photos:PreparedMedia[],token:string,version:string,fetcher:typeof fetch=fetch,now=Date.now()):Promise<PublishResult>{
 const invalid=(plan.options?'Tùy chọn feed chưa hỗ trợ bài nhiều ảnh.':null)||validateTextPost(plan,now)||validatePhotoSet(photos);
 if(invalid)throw Error(invalid);
 if(!token.trim()||!/^v\d{2}\.0$/.test(version))throw Error('Cấu hình Meta không hợp lệ.');
 async function request(url:string,body:FormData|URLSearchParams):Promise<{status:'accepted';id:string}|{status:'rejected';code?:number;subcode?:number}|{status:'unknown'}>{
  let response:Response;try{response=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${token}`},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(120_000)});}catch{return {status:'unknown'};}
  let data:{id?:unknown;error?:{code?:unknown;error_subcode?:unknown}};try{data=await response.json();}catch{return {status:'unknown'};}
  if(response.ok&&typeof data.id==='string'&&/^\d+(?:_\d+)?$/.test(data.id))return {status:'accepted',id:data.id};
  if(response.status>=400&&response.status<500&&typeof data.error?.code==='number'&&![1,2,4,17,32,341,613].includes(data.error.code))return {status:'rejected',code:data.error.code,...(typeof data.error.error_subcode==='number'?{subcode:data.error.error_subcode}:{})};
  return {status:'unknown'};
 }
 const ids:string[]=[];
 for(const photo of photos){
  const form=new FormData();form.set('source',new Blob([new Uint8Array(photo.bytes)],{type:photo.mimeType}),photo.name);form.set('published','false');if(plan.timing.kind==='scheduled')form.set('temporary','true');
  const result=await request(`https://graph.facebook.com/${version}/${plan.pageId}/photos`,form);if(result.status!=='accepted')return result;
  if(!/^\d+$/.test(result.id))return {status:'unknown'};ids.push(result.id);
 }
 const form=new URLSearchParams({message:plan.message});
 ids.forEach((id,index)=>form.set(`attached_media[${index}]`,JSON.stringify({media_fbid:id})));
 if(plan.timing.kind==='scheduled'){form.set('published','false');form.set('scheduled_publish_time',String(Math.floor(Date.parse(plan.timing.at)/1000)));form.set('unpublished_content_type','SCHEDULED');}
 return request(`https://graph.facebook.com/${version}/${plan.pageId}/feed`,form);
}
