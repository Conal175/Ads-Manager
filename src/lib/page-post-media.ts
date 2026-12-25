import {validateTextPost,type PublishResult,type PublishTiming} from './page-post-publisher';
/** Conservative application limit to fit a serverless request. Not a Meta limit. */
export const MAX_POST_MEDIA_BYTES=3_000_000;
export type PreparedMedia={name:string;mimeType:'image/jpeg'|'image/png'|'video/mp4';bytes:Uint8Array};
export function validatePostMedia(media:PreparedMedia):string|null {
 if(!media.name||media.name.length>200||/[\0\r\n]/.test(media.name))return 'Tên file không hợp lệ.';
 const b=media.bytes;
 if(!(b instanceof Uint8Array)||!b.byteLength||b.byteLength>MAX_POST_MEDIA_BYTES)return 'Chỉ hỗ trợ một file tối đa 3 MB trong phiên bản này.';
 const jpeg=media.mimeType==='image/jpeg'&&b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
 const png=media.mimeType==='image/png'&&b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
 const mp4=media.mimeType==='video/mp4'&&b.length>=12&&String.fromCharCode(...b.slice(4,8))==='ftyp';
 return jpeg||png||mp4?null:'Chỉ hỗ trợ file JPEG, PNG hoặc MP4 có nội dung hợp lệ.';
}
/** Not wired to a route. Calling code must claim a durable, confirmed review first. */
export async function publishSingleMedia(input:{pageId:string;message:string;timing:PublishTiming;media:PreparedMedia},token:string,version:string,fetcher:typeof fetch=fetch,now=Date.now()):Promise<PublishResult>{
 const error=validatePostMedia(input.media);if(error)throw new Error(error);
 const planError=validateTextPost({pageId:input.pageId,message:input.message,timing:input.timing},now);if(planError)throw new Error(planError);
 if(!/^\d{1,30}$/.test(input.pageId)||!token.trim()||!/^v\d{2}\.0$/.test(version))throw new Error('Cấu hình Meta không hợp lệ.');
 const video=input.media.mimeType==='video/mp4';const form=new FormData();
 // Copy the byte buffer so unrelated typed-array views cannot alter the payload.
 const bytes=new Uint8Array(input.media.bytes);form.set('source',new Blob([bytes],{type:input.media.mimeType}),input.media.name);
 form.set(video?'description':'caption',input.message);
 if(input.timing.kind==='scheduled'){
  const timestamp=Date.parse(input.timing.at);if(!Number.isFinite(timestamp))throw new Error('Thời gian hẹn không hợp lệ.');
  form.set('published','false');form.set('scheduled_publish_time',String(Math.floor(timestamp/1000)));
 }
 const host=video?'graph-video.facebook.com':'graph.facebook.com';
 let response:Response;try{response=await fetcher(`https://${host}/${version}/${input.pageId}/${video?'videos':'photos'}`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(120000)});}catch{return {status:'unknown'};}
 let body:{id?:unknown;post_id?:unknown;error?:{code?:unknown;error_subcode?:unknown}};try{body=await response.json();}catch{return {status:'unknown'};}
 const id=typeof body.post_id==='string'?body.post_id:body.id;
 if(response.ok&&typeof id==='string'&&/^\d+(?:_\d+)?$/.test(id))return {status:'accepted',id};
 if(response.status>=400&&response.status<500&&typeof body.error?.code==='number'&&![1,2,4,17,32,341,613].includes(body.error.code))return {status:'rejected',code:body.error.code,...(typeof body.error.error_subcode==='number'?{subcode:body.error.error_subcode}:{})};
 return {status:'unknown'};
}
