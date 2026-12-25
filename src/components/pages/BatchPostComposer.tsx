'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {PostDriveBrowserProvider,PostMediaSelector,type PostMediaChoice} from './PostMediaSelector';
import {submitReviewedPosts,type BatchOutcome,type BatchReview} from '@/lib/batch-page-post';

type Item={key:number;message:string;date:string;media:PostMediaChoice[]};
const empty=(key:number):Item=>({key,message:'',date:'',media:[]});
async function api(body:object,file?:File){
 const form=file?new FormData():null;if(form&&file){form.set('payload',JSON.stringify(body));form.set('file',file);}
 const res=await fetch('/api/meta/page-publish',{method:'POST',...(form?{body:form}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),cache:'no-store'});
 return {ok:res.ok,data:await res.json()};
}
function ReviewMedia({review,onReady}:{review:BatchReview;onReady:(id:string,ready:boolean)=>void}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let active=true,objectUrl='';onReady(review.id,false);
  if(review.drive_video){setUrl(`/api/meta/page-publish/video-preview?id=${encodeURIComponent(review.id)}`);return()=>{active=false;};}
  fetch('/api/meta/page-publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'mediaPreview',id:review.id}),cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const blob=await r.blob();if(!active)return;objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);onReady(review.id,true);}).catch(()=>{if(active)setError(true);});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[review.id,review.drive_video,onReady]);
 if(error)return <p role="alert" className="text-sm text-red-700">Không tải được media xem lại; chưa thể xác nhận danh sách.</p>;
 if(!url)return <p className="text-sm">Đang tải media xem lại…</p>;
 return review.media_type?.startsWith('video/')?<video controls preload="metadata" src={url} onLoadedMetadata={()=>onReady(review.id,true)} onError={()=>{onReady(review.id,false);setError(true);}} className="mt-2 max-h-48 max-w-full rounded"/>:<img src={url} alt="Media bài viết được xem lại" className="mt-2 max-h-48 max-w-full rounded object-contain"/>;
}
export function BatchPostComposer({pageId,pageName,onBusyChange}:{pageId:string;pageName:string;onBusyChange:(busy:boolean)=>void}){
 const [items,setItems]=useState<Item[]>([empty(1),empty(2)]),[nextKey,setNextKey]=useState(3),[reviews,setReviews]=useState<BatchReview[]>([]),[ready,setReady]=useState<Record<string,boolean>>({}),[results,setResults]=useState<Record<string,BatchOutcome>>({});
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[notice,setNotice]=useState('');const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{if(!busy)return;const handler=(e:BeforeUnloadEvent)=>{e.preventDefault();};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[busy]);
 const markReady=useCallback((id:string,ok:boolean)=>setReady(old=>({...old,[id]:ok})),[]);
 function change(key:number,patch:Partial<Item>){if(busy||sent)return;setItems(old=>old.map(i=>i.key===key?{...i,...patch}:i));setReviews([]);setReady({});}
 function remove(key:number){if(busy||sent)return;setItems(old=>old.filter(i=>i.key!==key));setReviews([]);setReady({});}
 function setWorking(value:boolean){setBusy(value);onBusyChange(value);}
 async function prepare(){
  if(busy||sent)return;
  const now=Date.now();for(let index=0;index<items.length;index++){
   const item=items[index],when=new Date(item.date).getTime();
   if(!item.message.trim()||Array.from(item.message).length>20000){setNotice(`Bài ${index+1}: nhập nội dung không trống, tối đa 20.000 ký tự.`);return;}
   if(!item.date||!Number.isFinite(when)||when<now+11*60_000||when>now+30*86400_000){setNotice(`Bài ${index+1}: chọn giờ từ ít nhất 11 phút đến 30 ngày tới.`);return;}
  }
  setWorking(true);setNotice('Đang chuẩn bị bản xem lại. Chưa gửi Meta.');setReviews([]);setReady({});
  const prepared:BatchReview[]=[];
  try{for(let index=0;index<items.length;index++){
   if(!mounted.current)return;
   const item=items[index],media=item.media[0];const attachment=media?.source==='device'?{source:'device'}:media?.source==='drive'?{source:'drive',file:{...media.file,productId:media.productId,folderId:media.folderId}}:undefined;
   const response=await api({action:'review',pageId,message:item.message,timing:'scheduled',scheduledAt:new Date(item.date).toISOString(),...(attachment?{media:attachment}:{})},media?.source==='device'?media.file:undefined);
   if(!response.ok)throw Error(`Bài ${index+1}: ${response.data.error||'Không thể tạo bản xem lại.'}`);
   prepared.push(response.data.review);
  }if(mounted.current){setReviews(prepared);setNotice('Hãy kiểm tra từng bài và giờ. Chưa có bài nào gửi Meta.');}}
  catch(e){if(mounted.current)setNotice(`${e instanceof Error?e.message:'Không thể chuẩn bị.'} Chưa có bài nào gửi Meta.`);}
  finally{if(mounted.current)setWorking(false);else onBusyChange(false);}
 }
 async function confirm(){
  if(busy||sent||reviews.length!==items.length||reviews.some(r=>r.media_name&&!ready[r.id]))return;
  if(!window.confirm(`Xác nhận gửi ${reviews.length} lịch bài riêng lên Trang ${pageName}? Các bài sẽ được gửi lần lượt tới Meta.`))return;
  setSent(true);setWorking(true);setNotice('Đang gửi lần lượt. Không đóng hoặc rời trang; ứng dụng dừng nếu có lỗi hoặc kết quả không rõ.');
  try{const result=await submitReviewedPosts(reviews,async id=>(await api({action:'confirm',id,confirm:true})).data,item=>{if(mounted.current)setResults(old=>({...old,[item.id]:item}));},()=>mounted.current);
   if(mounted.current){const accepted=result.filter(r=>r.status==='accepted').length;setNotice(`Meta tiếp nhận ${accepted}/${reviews.length} lịch. Hãy kiểm tra trạng thái từng bài bên dưới và trên Facebook; các bài chưa gửi không tự được gửi lại.`);}}
  finally{if(mounted.current)setWorking(false);else onBusyChange(false);}
 }
 const allReady=reviews.length===items.length&&reviews.every(r=>!r.media_name||ready[r.id]);
 return <PostDriveBrowserProvider><section className="space-y-4 rounded-2xl border bg-white p-5"><div><h2 className="text-lg font-bold">Lên lịch nhiều bài</h2><p className="mt-1 text-sm text-slate-600">Trang: <strong>{pageName}</strong> · {pageId}. Mỗi bài có nội dung, media và giờ riêng; tối đa 5 bài mỗi lần.</p><p className="mt-1 text-xs text-amber-800">Gửi lần lượt, không phải một giao dịch chung. Ảnh/video từ thiết bị tối đa 3 MB; video MP4 từ Drive dưới 100 MB mỗi bài. Nội dung chưa gửi sẽ mất nếu rời trang.</p></div>
 <fieldset disabled={busy||sent} className="space-y-3 disabled:opacity-75">{items.map((item,index)=><article key={item.key} className="space-y-3 rounded-xl border p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Bài {index+1}</h3><button type="button" disabled={items.length===1} onClick={()=>remove(item.key)} className="text-sm text-red-700 underline disabled:opacity-40">Xóa bài</button></div><label className="block text-sm font-semibold">Nội dung<textarea rows={4} value={item.message} onChange={e=>change(item.key,{message:e.target.value})} className="mt-1 block w-full rounded-lg border p-2 font-normal" placeholder="Nhập nội dung bài viết"/></label><label className="block text-sm font-semibold">Thời gian đăng theo múi giờ thiết bị<input type="datetime-local" value={item.date} onChange={e=>change(item.key,{date:e.target.value})} className="mt-1 block rounded-lg border p-2 font-normal"/></label><details><summary className="cursor-pointer text-sm font-semibold">Ảnh/video {item.media[0]&&`· ${item.media[0].file.name}`}</summary><div className="mt-2"><PostMediaSelector choices={item.media} onChange={media=>change(item.key,{media})}/></div></details></article>)}<button type="button" disabled={items.length>=5} onClick={()=>{setItems(old=>[...old,empty(nextKey)]);setNextKey(n=>n+1);setReviews([]);setReady({});}} className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-40">+ Thêm bài</button></fieldset>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||sent||!items.length} onClick={prepare} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy?'Đang xử lý…':'Xem lại toàn bộ lịch'}</button>{sent&&<button type="button" disabled={busy} onClick={()=>{setItems([empty(nextKey)]);setNextKey(n=>n+1);setSent(false);setReviews([]);setReady({});setResults({});setNotice('');}} className="rounded-lg border px-4 py-2 text-sm">Tạo danh sách mới</button>}</div>
 {notice&&<p role="status" className="text-sm text-slate-700">{notice}</p>}
 {reviews.length>0&&<section className="space-y-3 rounded-xl border border-amber-400 bg-amber-50 p-4"><h3 className="font-bold">Xem lại trước khi xác nhận</h3><p className="text-xs">Kiểm tra nội dung, media và giờ của từng bài. Các bản xem lại hết hạn sau 10 phút.</p>{reviews.map((review,index)=>{const result=results[review.id];return <article key={review.id} className="rounded-lg border bg-white p-3 text-sm"><strong>Bài {index+1} · {pageName}</strong><p className="mt-2 whitespace-pre-wrap break-words">{review.message}</p><p className="mt-2">Giờ: {review.scheduled_at?`${new Date(review.scheduled_at).toLocaleString('vi-VN')} · UTC ${new Date(review.scheduled_at).toISOString()}`:'—'}</p>{review.media_name&&review.media_type?<><p>Media: {review.media_name}</p><ReviewMedia review={review} onReady={markReady}/></>:<p>Chỉ văn bản</p>}{result&&<p className="mt-2 font-semibold">{({accepted:'Meta đã tiếp nhận',rejected:'Bị từ chối / chưa gửi',unknown:'Chưa rõ kết quả — kiểm tra Facebook, không gửi lại',not_sent:'Chưa gửi'} as const)[result.status]} {result.metaId&&`· ID ${result.metaId}`} {result.detail&&`· ${result.detail}`}</p>}</article>;})}<button type="button" disabled={busy||sent||!allReady} onClick={confirm} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Xác nhận gửi {reviews.length} lịch lên Meta</button></section>}
 </section></PostDriveBrowserProvider>;
}
