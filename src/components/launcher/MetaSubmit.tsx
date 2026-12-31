'use client';
import {useState,useRef,useEffect} from 'react';
import type {Plan} from '@/lib/paused-plan';

import {describeMeta,type MetaDetail} from '@/lib/launcher-diagnostics';
function ErrorInfo({info}:{info:MetaDetail}){
 return <div className="break-words space-y-1">
  <p className="text-amber-500">{describeMeta(info)}</p>
  <details><summary>Chi tiết kỹ thuật</summary>
   <p>HTTP {info.http_status} · API {info.api_version} · {info.type} {info.is_transient===true?'· Lỗi tạm thời':''}</p>
   {info.fbtrace_id&&<p>Mã truy vết Meta · {info.fbtrace_id}</p>}
  </details>
 </div>
}
type Entry={last_validation?:{at:string;status:string;detail?:MetaDetail};meta_error?:MetaDetail;group_name?:string;available:boolean;mode:string;single:boolean;name:string;created_at:string;id:string;status:string;stage:string;campaign_id:string;adset_id:string;ad_id:string;error_code:number};
type Review={id:string;accountName:string;plan:Plan};
type Drive={state:'review'|'processing';name:string;id?:string;selection?:string;size:number};
export function MetaSubmit({payload,account,scheduled,clearSchedule}:{payload:object;account:string;scheduled:boolean;clearSchedule:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 const [busy,setBusy]=useState(false),[review,setReview]=useState<Review>(),[snapshot,setSnapshot]=useState('');
 const [message,setMessage]=useState(''),[history,setHistory]=useState<Entry[]>([]);
 async function validateGroup(id:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);setMessage('Đang kiểm tra nhóm đã lưu, không tạo quảng cáo…');
  try{
   const res=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({account,action:'validateAdset',id})});
   const data=await res.json();
   if(!res.ok||!data.validation){setMessage(data.error||'Chưa xác minh được kết quả.');return}
   setHistory(data.history);setMessage('Đã kiểm tra bản gửi cũ · Chỉ kiểm tra, không tạo.');
  }catch{setMessage('Chưa đọc được kết quả. Mở lại lịch sử để đối chiếu.')}finally{lock.current=false;setBusy(false)}
 }
 async function verify(id:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);
  try{
   const res=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({account,action:'verify',id})});
   const data=await res.json();setMessage(data.verification||data.error);
  }catch{setMessage('Không đọc được dữ liệu Meta.')}finally{lock.current=false;setBusy(false)}
 }
 const current=JSON.stringify(payload);
 const [drive,setDrive]=useState<Drive>(),[uploading,setUploading]=useState(false);
 const polls=useRef(0);
 useEffect(()=>{
  if(!drive||drive.state!=='processing'||busy||current!==snapshot||polls.current>=6)return;
  const timer=setTimeout(()=>{if(dialog.current?.open){polls.current++;void send('review')}},6000);
  return ()=>clearTimeout(timer);
 },[drive,current,busy,snapshot]);
 const retry=useRef<string|undefined>(undefined);
 async function send(action:'review'|'confirm'|'history'|'upload'|'closeFailure',entry?:Entry){
  if(action==='closeFailure'&&!window.confirm('Đóng lần gửi lỗi và cho phép tạo chiến dịch mới? Chiến dịch và nhóm cũ vẫn giữ nguyên trên Meta. Tạo lại có thể trùng.'))return;
  if(action==='review'&&(!drive||entry))retry.current=entry?.id;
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
   const r=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...(action==='review'||action==='upload'?payload:{}),action,account,selection:drive?.selection,id:entry?.id||review?.id,resume:action==='confirm'?review?.plan.recovery?.id:retry.current,confirm:action==='closeFailure'?'KEEP_PARENTS':action==='confirm'?'CAMPAIGN_OFF':undefined})});
   const data=await r.json();if(!r.ok){if(data.history)setHistory(data.history);setMessage(data.error);return}
   if(data.drive){setDrive(data.drive);setSnapshot(current);return}
   if(action==='review'||action==='upload'){setReview(data);setSnapshot(current)}
   else{
    setHistory(data.history);
    setMessage(action==='closeFailure'?'Đã đóng lần gửi lỗi. Không thay đổi gì trên Meta.':action==='history'?(data.history.length?'5 lần gửi gần nhất của bạn':'Chưa có lần gửi nào.'):data.result.status==='completed'?'Đã tạo trên Meta. Chiến dịch tắt, nhóm và bài bật.':'Dừng tại '+data.result.stage+(data.result.field?' · Trường lỗi '+data.result.field:'')+(data.result.subcode?' · Mã phụ '+data.result.subcode:'')+'. Kiểm tra các ID đã tạo trên Meta trước khi xử lý tiếp.');
   }
  }catch{setMessage('Không nhận được phản hồi. Xem lịch sử trước khi gửi lại.')}
  finally{setUploading(false);lock.current=false;setBusy(false)}
 }
 const p=review?.plan;
 const copy=(p?.story?.video_data??p?.story?.link_data) as {message?:string}|undefined;
 const mobile=JSON.stringify(p?.target.publisher_platforms)==='["facebook"]'&&JSON.stringify(p?.target.device_platforms)==='["mobile"]';
 return <>
  <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white" disabled={busy} onClick={()=>{retry.current=undefined;void send('history')}}>Lịch sử tạo</button>
  <dialog ref={dialog} className="m-auto max-h-[85dvh] w-[min(94vw,580px)] overflow-auto rounded-xl bg-white p-5 text-sm shadow-xl backdrop:bg-black/40" onCancel={e=>{if(busy)e.preventDefault()}}>
   <h2 className="text-lg font-semibold">Tạo quảng cáo trên Meta</h2>
   <p className="my-3 text-slate-600">{p?.recovery?.newGroup?'Vị trí thay đổi. Tạo nhóm và quảng cáo BẬT trong chiến dịch '+p.recovery.campaign+'. Giữ nguyên nhóm cũ '+p.recovery.adset+'.':p?.recovery?'Dùng lại chiến dịch '+p.recovery.campaign+' và nhóm '+p.recovery.adset+'. Giữ nguyên ngân sách, đối tượng và vị trí trên Meta. Chỉ tạo nội dung và quảng cáo BẬT.':'Chỉ tạo trên Meta sau khi xác nhận. Chiến dịch tắt, nhóm và bài bật.'}</p>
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
    <p className={mobile?'text-teal-500':'text-amber-500'}>Vị trí · {mobile?'Chỉ Facebook · Di động · '+(String(p.target.facebook_positions||'Tất cả vị trí Facebook')):'Tự động hoặc theo đối tượng, chưa giới hạn Facebook di động'}</p>
    {copy&&<div><strong>Nội dung · {copy.message?.length} ký tự</strong><p className="max-h-40 whitespace-pre-wrap overflow-auto">{copy.message}</p>
</div>}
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
   {history.map(x=><section key={x.id} className="my-2 space-y-2 rounded-lg border p-3">
    <strong className="break-all">{x.name}</strong>
    <p>{new Date(x.created_at).toLocaleString('vi-VN')} · {({needs_attention:'Cần xử lý',completed:'Đã tạo',rejected:'Đã dừng',sending:'Đang gửi hoặc chưa rõ kết quả'} as Record<string,string>)[x.status]} · {({campaign:'Chiến dịch',adset:'Nhóm',creative:'Nội dung',ad:'Quảng cáo'} as Record<string,string>)[x.stage]}</p>
    {x.group_name&&<p>Nhóm · {x.group_name}</p>}
    {x.meta_error&&<ErrorInfo info={x.meta_error}/>}
    {!x.meta_error&&x.error_code&&<p className="text-amber-500">Meta #{x.error_code} · {x.error_code===100?'Kiểm tra tham số ở bước này.':x.error_code===190?'Kiểm tra phiên truy cập.':'Kiểm tra quyền truy cập.'}</p>}
    <p>Chiến dịch {x.campaign_id||'—'} · Nhóm {x.adset_id||'—'} · Quảng cáo {x.ad_id||'—'}</p>
    {x.last_validation&&<div className="rounded border p-2" role="status">
     <strong>Kiểm tra nhóm · {x.last_validation.status==='valid'?'Hợp lệ':x.last_validation.status==='rejected'?'Meta từ chối':'Chưa xác định'}</strong>
     <p>{new Date(x.last_validation.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} (giờ VN)</p>
     {x.last_validation.detail&&<ErrorInfo info={x.last_validation.detail}/>}
    </div>}
    {x.campaign_id&&!x.adset_id&&x.stage==='adset'&&x.status==='rejected'&&<div>
     <button type="button" className="rounded border p-2 font-semibold" disabled={busy} onClick={()=>validateGroup(x.id)}>Kiểm tra nhóm với Meta · Không tạo</button>
     <p>Dùng cấu hình ở lần gửi này, không dùng bản nháp hiện tại.</p>
    </div>}
    {x.ad_id&&x.status==='completed'&&<a href={'/comments?history='+x.ad_id} target="_blank" rel="noreferrer">Seeding ↗</a>}
    {x.campaign_id&&<button disabled={busy} type="button" onClick={()=>verify(x.id)}>Đối chiếu với Meta</button>}
    {x.campaign_id&&<a className="block text-blue-500" target="_blank" rel="noreferrer" href={'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+encodeURIComponent(account)+'&selected_campaign_ids='+x.campaign_id}>Đối chiếu chiến dịch ↗</a>}
    {x.available&&x.single&&['needs_attention','rejected'].includes(x.status)&&x.stage==='creative'&&!!x.error_code&&<div className="flex flex-wrap gap-3">
     {x.mode==='messages'&&<button type="button" disabled={busy} className="rounded bg-blue-700 p-2 text-white" onClick={()=>send('review',x)}>Rà soát trong chiến dịch cũ · Messenger</button>}
     {x.status==='needs_attention'&&<button type="button" disabled={busy} onClick={()=>send('closeFailure',x)}>Đóng lần gửi lỗi</button>}
    </div>}
   </section>)}
   <div className="mt-4 flex flex-wrap items-center gap-3">
    <button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>Đóng</button>
    {account&&<button type="button" disabled={busy} onClick={()=>send('history')}>Lịch sử gửi</button>}
    {account&&<a target="_blank" rel="noreferrer" className="text-blue-700" href={'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act='+encodeURIComponent(account)}>Ads Manager ↗</a>}
    {p&&<button type="button" disabled={busy||snapshot!==current} className="rounded-lg bg-blue-700 p-2 text-white" onClick={()=>send('confirm')}>{p.recovery?.newGroup?'Xác nhận tạo nhóm và quảng cáo BẬT':p.recovery?'Xác nhận tạo quảng cáo BẬT trong nhóm cũ':'Xác nhận · Camp tắt, nhóm và bài bật'}</button>}
   </div>
  </dialog>
 </>;
}

