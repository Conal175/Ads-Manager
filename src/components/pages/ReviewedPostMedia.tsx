'use client';
import {useEffect,useRef,useState} from 'react';
/** Only unlock confirmation after the reviewed media has actually loaded. Retrying never submits to Meta. */
export function ReviewedPostMedia({id,mime,driveVideo,onReady}:{id:string;mime:string;driveVideo?:boolean;onReady:(ready:boolean)=>void}){
 const [url,setUrl]=useState(''),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),canReady=useRef(false);
 function clearTimer(){if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}}
 useEffect(()=>{
  let active=true,objectUrl='';const controller=new AbortController();
  canReady.current=true;onReady(false);setUrl('');setError('');
  timer.current=setTimeout(()=>{controller.abort();if(active){canReady.current=false;onReady(false);setError('Tải media xem lại quá lâu. Hãy thử tải lại hoặc tạo bản xem lại mới; chưa gửi Meta.');}},30000);
  if(driveVideo)setUrl(`/api/meta/page-publish/video-preview?id=${encodeURIComponent(id)}`);
  else fetch('/api/meta/page-publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'mediaPreview',id}),cache:'no-store',signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error('preview');const blob=await response.blob();if(!blob.size||blob.size>3_000_000||blob.type!==mime)throw Error('preview');if(!active||controller.signal.aborted)return;objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);})
   .catch(()=>{if(active&&!controller.signal.aborted){canReady.current=false;clearTimer();setError('Không tải được media xem lại. Hãy thử lại hoặc tạo bản xem lại mới; chưa gửi Meta.');}});
  return()=>{active=false;canReady.current=false;controller.abort();clearTimer();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[id,mime,driveVideo,onReady,attempt]);
 function loaded(){if(!canReady.current)return;clearTimer();onReady(true);}
 function failed(){canReady.current=false;clearTimer();onReady(false);setError('Không hiển thị được media xem lại. Hãy thử lại hoặc tạo bản xem lại mới; chưa gửi Meta.');}
 if(error)return <div role="alert" className="text-sm text-red-700"><p>{error}</p><button type="button" onClick={()=>setAttempt(n=>n+1)} className="mt-2 rounded border px-3 py-1 underline">Tải lại media xem lại</button></div>;
 if(!url)return <p>Đang tải media xem lại…</p>;
 return mime.startsWith('video/')?<video controls preload="metadata" src={url} onLoadedMetadata={loaded} onError={failed} className="mt-2 max-h-48 max-w-full rounded"/>:<img src={url} alt="Media được gửi đến Meta" onLoad={loaded} onError={failed} className="mt-2 max-h-48 max-w-full rounded object-contain"/>;
}
