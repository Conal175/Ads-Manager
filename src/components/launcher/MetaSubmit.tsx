'use client';
import {useState,useRef,useEffect} from 'react';
import type {Plan} from '@/lib/paused-plan';

type Entry={id:string;status:string;stage:string;campaign_id:string;adset_id:string;ad_id:string;error_code:number};
type Review={id:string;accountName:string;plan:Plan};
type Drive={state:'review'|'processing';name:string;id?:string;selection?:string;size:number};
export function MetaSubmit({payload,account,scheduled,clearSchedule}:{payload:object;account:string;scheduled:boolean;clearSchedule:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [busy,setBusy]=useState(false),[review,setReview]=useState<Review>(),[snapshot,setSnapshot]=useState('');
 const [message,setMessage]=useState(''),[history,setHistory]=useState<Entry[]>([]);
 const current=JSON.stringify(payload);
 const [drive,setDrive]=useState<Drive>(),[uploading,setUploading]=useState(false);
 const polls=useRef(0);
 useEffect(()=>{
  if(!drive||drive.state!=='processing'||busy||current!==snapshot||polls.current>=6)return;
  const timer=setTimeout(()=>{if(dialog.current?.open){polls.current++;void send('review')}},6000);
  return ()=>clearTimeout(timer);
 },[drive,current,busy,snapshot]);
 async function send(action:'review'|'confirm'|'history'|'upload'){
  if(lock.current)return;
  if(action==='confirm'&&(!review||current!==snapshot))return;
  if(action==='upload'&&(!drive?.selection||snapshot!==current))return;
  if(!dialog.current?.open){dialog.current?.showModal();polls.current=0}
  setDrive(undefined);setUploading(action==='upload');
  if(scheduled&&action!=='history'){
   setReview(undefined);setHistory([]);setMessage('Tạo ở trạng thái tạm dừng yêu cầu bỏ lịch chạy trong bản soạn. Anh có thể đặt lịch sau trên Meta.');return;
  }
  lock.current=true;setBusy(true);setMessage('');
  setReview(undefined);setHistory([]);
  try{
   const r=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...(action==='review'||action==='upload'?payload:{}),action,account,selection:drive?.selection,id:review?.id,confirm:action==='confirm'?'PAUSED':undefined})});
   const data=await r.json();if(!r.ok){setMessage(data.error);return}
   if(data.drive){setDrive(data.drive);setSnapshot(current);return}
   if(action==='review'||action==='upload'){setReview(data);setSnapshot(current)}
   else{
    setHistory(data.history);
    setMessage(action==='history'?(data.history.length?'5 lần gửi gần nhất của bạn':'Chưa có lần gửi nào.'):data.result.status==='completed'?'Đã tạo trên Meta. Cả 3 cấp đang tạm dừng.':'Dừng tại '+data.result.stage+'. Kiểm tra các ID đã tạo trên Meta trước khi xử lý tiếp.');
   }
  }catch{setMessage('Không nhận được phản hồi. Xem lịch sử trước khi gửi lại.')}
  finally{setUploading(false);lock.current=false;setBusy(false)}
 }
 const p=review?.plan;
 return <>
  <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white" disabled={busy} onClick={()=>send('review')}>Tạo trên Meta · Tạm dừng</button>
  <dialog ref={dialog} className="m-auto max-h-[85dvh] w-[min(94vw,580px)] overflow-auto rounded-xl bg-white p-5 text-sm shadow-xl backdrop:bg-black/40" onCancel={e=>{if(busy)e.preventDefault()}}>
   <h2 className="text-lg font-semibold">Tạo quảng cáo trên Meta</h2>
   <p className="my-3 text-slate-600">Tạo mới 1 chiến dịch, 1 nhóm và 1 quảng cáo thật. Cả 3 cấp đều PAUSED. Không gửi bản sao.</p>
   {busy&&<p role="status">{uploading?'Đang chuyển video Google Drive sang Meta. Giữ cửa sổ mở…':'Đang kiểm tra, vui lòng chờ…'}</p>}
   {message&&<p role="status" className="my-3 rounded-lg bg-slate-100 p-3">{message}</p>}
   {scheduled&&!busy&&<button type="button" className="rounded border p-2" onClick={()=>{clearSchedule();dialog.current?.close()}}>Bỏ lịch trong bản soạn và quay lại</button>}
   {drive&&<section className="space-y-3 rounded-lg bg-blue-50 p-4">
    <strong className="break-all">{drive.name}</strong>
    {drive.state==='review'?<>
     <p>{(drive.size/1000000).toFixed(1)} MB · Google Drive → Thư viện video TKQC {account}</p>
     <p>Bước này chỉ tải video. Quảng cáo được tạo sau khi anh xác nhận riêng.</p>
     <button type="button" disabled={busy||snapshot!==current} className="rounded-lg bg-blue-700 px-4 py-2 text-white" onClick={()=>send('upload')}>Tải từ Drive lên Meta</button>
    </>:<>
     <p>Meta đang xử lý video {drive.id}. {polls.current<6?'Đang tự kiểm tra ảnh bìa…':'Có thể đóng rồi mở lại để kiểm tra, không cần tải lại.'}</p>
     <button type="button" className="text-blue-700" onClick={()=>send('review')}>Kiểm tra lại video</button>
    </>}
   </section>}
   {p&&<div className="space-y-2 break-words border-y py-3">
    <strong>{review.accountName} · {p.accountId} · Trang {p.pageId}</strong>
    <p>{p.campaignName} → {p.adsetName} → {p.adName}</p>
    <p>{p.cbo?'Chiến dịch':'Nhóm'} · {p.dailyBudgetMinor.toLocaleString('vi-VN')} ₫/ngày · Đấu giá · Không thuộc danh mục đặc biệt</p>
    <p>{[p.objective,p.label,p.destination,p.pixel,p.event].filter(Boolean).join(' · ')}</p>
    <p>{p.story?(p.imageFormat?'Ảnh · '+p.imageFormat:'Video '+p.postId)+' · '+p.link:'Bài viết '+p.pageId+'_'+p.postId+' · Giữ nguyên liên kết, nút và nội dung gốc'}</p>
    {p.mode==='messages'&&p.story&&<p>{p.flowId?'Luồng chào Meta · '+((payload as {metaResources?:{id:string;kind:string;name:string}[]}).metaResources?.find(r=>r.kind==='flows'&&r.id===p.flowId)?.name||p.flowId):'Không sử dụng luồng chào'}</p>}
    {p.tags&&<p>{p.tags}</p>}
    <details><summary>Chi tiết đối tượng gửi sang Meta</summary>
    <pre className="whitespace-pre-wrap break-all rounded bg-slate-50 p-2 text-xs">{JSON.stringify(p.target,null,2)}</pre></details>
    {p.story&&<details><summary>Nội dung và nút hành động</summary><pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(p.story,(k,v)=>k==='image_url'?undefined:v,2)}</pre></details>}
    {snapshot!==current&&<p>Đã thay đổi cấu hình. Đóng và rà soát lại.</p>}
   </div>}
   {history.map(x=><p key={x.id} className="my-2 rounded border p-2">{x.status} · {x.stage} {x.error_code?'· Mã Meta '+x.error_code:''}<br/>Chiến dịch {x.campaign_id||'—'} · Nhóm {x.adset_id||'—'} · Quảng cáo {x.ad_id||'—'}</p>)}
   <div className="mt-4 flex flex-wrap items-center gap-3">
    <button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>Đóng</button>
    {account&&<button type="button" disabled={busy} onClick={()=>send('history')}>Lịch sử gửi</button>}
    {account&&<a target="_blank" rel="noreferrer" className="text-blue-700" href={'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+encodeURIComponent(account)}>Ads Manager ↗</a>}
    {p&&<button type="button" disabled={busy||snapshot!==current} className="rounded-lg bg-blue-700 p-2 text-white" onClick={()=>send('confirm')}>Xác nhận tạo 3 cấp PAUSED</button>}
   </div>
  </dialog>
 </>;
}
