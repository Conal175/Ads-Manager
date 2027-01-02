import type {VideoSnapshot} from './page-video-upload';
import {validId} from './meta-ad-management';

export async function underDriveRoot(file:string,root:string,parent:(id:string)=>Promise<string|undefined>){
 const visited=new Set<string>();
 for(let id:string|undefined=file;id&&visited.size<32;){
  if(!/^[\w-]{1,256}$/.test(id)||visited.has(id))return false;
  if(id===root)return visited.size>0;
  visited.add(id);
  id=await parent(id);
 }
 return false;
}

type Result={state:'unknown'|'rejected';code?:number}|{state:'processing';id:string};
export async function sendAdVideo(token:string,version:string,account:string,file:VideoSnapshot,bytes:Uint8Array,request=fetch):Promise<Result>{
 if(!token||!validId(account)||!/^v\d{2}\.0$/.test(version)||bytes.length!==file.size||file.mimeType!=='video/mp4'||file.size<1||file.size>=100000000)throw Error('Invalid video upload');
 const form=new FormData();
 form.set('title',file.name);
 form.set('source',new Blob([new Uint8Array(bytes)],{type:'video/mp4'}),'video.mp4');
 try{
  const res=await request('https://graph-video.facebook.com/'+version+'/act_'+account+'/advideos',{
   method:'POST',body:form,headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(105000)
  });
  const data=await res.json();
  if(res.ok&&!data.error&&validId(data.id))return {state:'processing',id:data.id};
  if([400,401,403].includes(res.status)&&typeof data.error?.code==='number'&&!data.error.is_transient)return {state:'rejected',code:data.error.code};
 }catch{/* Never repeat an ambiguous write. */}
 return {state:'unknown'};
}
export function videoState(video:Record<string,unknown>){
 const status=(video.status as {video_status?:string})?.video_status;
 const images=(video.thumbnails as {data?:{uri?:string;is_preferred?:boolean}[]})?.data;
 const cover=images?.find(t=>t.is_preferred)?.uri||images?.[0]?.uri||video.picture;
 if(status==='error')return {state:'error'} as const;
 if(status!=='ready'||typeof cover!=='string'||!cover.startsWith('https://'))return {state:'processing'} as const;
 return {state:'ready',cover} as const;
}
