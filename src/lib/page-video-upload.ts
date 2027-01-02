/**
 * Upload orchestration for a Drive video. NOT wired to the UI or production routes.
 * Call only after durable review, revalidation and an explicit user confirmation.
 * The caller must provide authenticated Drive range reads and a stable, monotonic
 * metadata version. No caller may retry an uncertain finish automatically.
 */
import {validateTextPost,type PublishTiming} from './page-post-publisher';
// User requested videos strictly below 100 MB (decimal).
export const MAX_DRIVE_VIDEO_BYTES=99_999_999;
export type VideoSnapshot={id:string;name:string;size:number;version:string;mimeType:'video/mp4'};
type Reader={metadata:()=>Promise<VideoSnapshot>;readRange:(start:number,endExclusive:number)=>Promise<Uint8Array>};
type VideoResult={status:'accepted';videoId:string}|{status:'rejected';reason:string}|{status:'unknown';phase:'start'|'transfer'|'finish';videoId?:string};
function sameFile(a:VideoSnapshot,b:VideoSnapshot){return a.id===b.id&&a.name===b.name&&a.size===b.size&&a.version===b.version&&a.mimeType===b.mimeType;}
function offset(value:unknown,max:number):number|null{if(typeof value!=='string'||!/^\d{1,9}$/.test(value))return null;const n=Number(value);return Number.isSafeInteger(n)&&n>=0&&n<=max?n:null;}
function id(value:unknown):value is string{return typeof value==='string'&&/^\d{1,40}$/.test(value);}
export async function uploadReviewedDriveVideo(plan:{pageId:string;message:string;timing:PublishTiming;video:VideoSnapshot},token:string,version:string,reader:Reader,fetcher:typeof fetch=fetch,now:()=>number=Date.now):Promise<VideoResult>{
 const invalid=validateTextPost(plan,now());if(invalid)return {status:'rejected',reason:invalid};
 const file=plan.video;
 if(!/^[A-Za-z0-9_-]{1,256}$/.test(file.id)||!file.name||!file.version||file.mimeType!=='video/mp4'||!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_DRIVE_VIDEO_BYTES||!token.trim()||!/^v\d{2}\.0$/.test(version))return {status:'rejected',reason:'Thông tin video hoặc cấu hình không hợp lệ.'};
 const url=`https://graph-video.facebook.com/${version}/${plan.pageId}/videos`;
 async function post(form:FormData):Promise<{ok:boolean;status:number;data:Record<string,unknown>}>{
  const response=await fetcher(url,{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(120_000)});
  const data=await response.json();if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid Meta response');return {ok:response.ok,status:response.status,data};
 }
 try{if(!sameFile(file,await reader.metadata()))return {status:'rejected',reason:'Video Drive đã thay đổi; hãy xem lại.'};}catch{return {status:'rejected',reason:'Không thể xác minh video Drive; chưa bắt đầu tải.'};}
 let videoId:string|undefined,session:string,start:number,end:number;
 try{
  const form=new FormData();form.set('upload_phase','start');form.set('file_size',String(file.size));
  const result=await post(form);if(!result.ok)return {status:'unknown',phase:'start'};
  const a=offset(result.data.start_offset,file.size),b=offset(result.data.end_offset,file.size);
  if(!id(result.data.video_id)||!id(result.data.upload_session_id)||a!==0||b===null||b<=a)return {status:'unknown',phase:'start'};
  videoId=result.data.video_id;session=result.data.upload_session_id;start=a;end=b;
 }catch{return {status:'unknown',phase:'start'};}
 while(start<file.size){
  let bytes:Uint8Array;
  try{if(!sameFile(file,await reader.metadata()))return {status:'rejected',reason:'Video Drive đã thay đổi; chưa hoàn tất đăng.'};bytes=await reader.readRange(start,end);if(bytes.length!==end-start||!sameFile(file,await reader.metadata()))return {status:'rejected',reason:'Không đọc được phiên bản video ổn định; chưa hoàn tất đăng.'};}
  catch{return {status:'rejected',reason:'Không thể đọc video Drive; chưa hoàn tất đăng.'};}
  try{
   const form=new FormData();form.set('upload_phase','transfer');form.set('upload_session_id',session);form.set('start_offset',String(start));form.set('video_file_chunk',new Blob([new Uint8Array(bytes)],{type:'application/octet-stream'}),'chunk');
   const result=await post(form);if(!result.ok)return {status:'unknown',phase:'transfer',videoId};
   const nextStart=offset(result.data.start_offset,file.size),nextEnd=offset(result.data.end_offset,file.size);
   if(nextStart!==end||nextEnd===null||nextEnd<nextStart||(nextStart<file.size&&nextEnd===nextStart))return {status:'unknown',phase:'transfer',videoId};
   start=nextStart;end=nextEnd;
  }catch{return {status:'unknown',phase:'transfer',videoId};}
 }
 try{if(!sameFile(file,await reader.metadata()))return {status:'rejected',reason:'Video Drive đã thay đổi; chưa hoàn tất đăng.'};}catch{return {status:'rejected',reason:'Không thể xác minh video Drive trước khi hoàn tất.'};}
 const late=validateTextPost(plan,now());if(late)return {status:'rejected',reason:late};
 try{
  const form=new FormData();form.set('upload_phase','finish');form.set('upload_session_id',session);form.set('description',plan.message);
  if(plan.timing.kind==='scheduled'){form.set('published','false');form.set('scheduled_publish_time',String(Math.floor(Date.parse(plan.timing.at)/1000)));}
  const result=await post(form);if(result.ok&&result.data.success===true)return {status:'accepted',videoId};
  // Meta can process a finish even when its response is lost or malformed.
  return {status:'unknown',phase:'finish',videoId};
 }catch{return {status:'unknown',phase:'finish',videoId};}
}
