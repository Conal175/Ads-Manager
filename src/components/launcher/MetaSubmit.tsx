'use client';
import {useState,useRef} from 'react';
import type {Plan} from '@/lib/paused-plan';

type Entry={id:string;status:string;stage:string;campaign_id:string;adset_id:string;ad_id:string;error_code:number};
type Review={id:string;accountName:string;plan:Plan};
export function MetaSubmit({payload,account}:{payload:object;account:string}){
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [busy,setBusy]=useState(false),[review,setReview]=useState<Review>(),[snapshot,setSnapshot]=useState('');
 const [message,setMessage]=useState(''),[history,setHistory]=useState<Entry[]>([]);
 const current=JSON.stringify(payload);
 async function send(action:'review'|'confirm'|'history'){
  if(lock.current)return;
  if(action==='confirm'&&(!review||current!==snapshot))return;
  dialog.current?.showModal();lock.current=true;setBusy(true);setMessage('');
  setReview(undefined);setHistory([]);
  try{
   const r=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...(action==='review'?payload:{}),action,account,id:review?.id,confirm:action==='confirm'?'PAUSED':undefined})});
   const data=await r.json();if(!r.ok){setMessage(data.error);return}
   if(action==='review'){setReview(data);setSnapshot(current)}
   else{
    setHistory(data.history);
    setMessage(action==='history'?(data.history.length?'5 lần gửi gần nhất của bạn':'Chưa có lần gửi nào.'):data.result.status==='completed'?'Đã tạo trên Meta. Cả 3 cấp đang tạm dừng.':'Dừng tại '+data.result.stage+'. Kiểm tra các ID đã tạo trên Meta trước khi xử lý tiếp.');
   }
  }catch{setMessage('Không nhận được phản hồi. Xem lịch sử trước khi gửi lại.')}
  finally{lock.current=false;setBusy(false)}
 }
 const p=review?.plan;
 return <>
  <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white" disabled={busy} onClick={()=>send('review')}>Tạo trên Meta · Tạm dừng</button>
  <dialog ref={dialog} className="m-auto max-h-[85dvh] w-[min(94vw,580px)] overflow-auto rounded-xl bg-white p-5 text-sm shadow-xl backdrop:bg-black/40" onCancel={e=>{if(busy)e.preventDefault()}}>
   <h2 className="text-lg font-semibold">Tạo quảng cáo trên Meta</h2>
   <p className="my-3 text-slate-600">Tạo mới 1 chiến dịch, 1 nhóm và 1 quảng cáo thật. Cả 3 cấp đều PAUSED. Không gửi bản sao.</p>
   {busy&&<p role="status">Đang xử lý, vui lòng chờ…</p>}
   {message&&<p role="status" className="my-3 rounded-lg bg-slate-100 p-3">{message}</p>}
   {p&&<div className="space-y-2 break-words border-y py-3">
    <strong>{review.accountName} · {p.accountId} · Trang {p.pageId}</strong>
    <p>{p.campaignName} → {p.adsetName} → {p.adName}</p>
    <p>{p.cbo?'Chiến dịch':'Nhóm'} · {p.dailyBudgetMinor.toLocaleString('vi-VN')} ₫/ngày · Đấu giá · Không thuộc danh mục đặc biệt</p>
    <p>{p.mode==='sales'?'Doanh số · Website · '+p.pixel+' · '+p.event:'Messenger · Cuộc trò chuyện'}</p>
    <p>{p.story?'Video '+p.postId+' · '+p.link:'Bài viết '+p.pageId+'_'+p.postId+' · Giữ nguyên liên kết, nút và nội dung gốc'}</p>
    {p.mode==='messages'&&p.story&&<p>{(p.story.video_data as {page_welcome_message?:string}).page_welcome_message?'Đã gắn lời chào Messenger':'Không có lời chào tùy chỉnh'}</p>}
    {p.tags&&<p>{p.tags}</p>}
    <p>Nhắm chọn thực tế · Mẫu đã chọn được ưu tiên so với trường nhập tay</p>
    <pre className="whitespace-pre-wrap break-all rounded bg-slate-50 p-2 text-xs">{JSON.stringify(p.target,null,2)}</pre>
    {p.story&&<details><summary>Nội dung, nút và mẫu hội thoại gửi đi</summary><pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(p.story,(k,v)=>k==='image_url'?undefined:v,2)}</pre></details>}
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
