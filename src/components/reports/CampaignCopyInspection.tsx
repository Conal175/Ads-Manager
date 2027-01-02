'use client';
import {useEffect,useRef,useState} from 'react';
type Kind='campaign'|'adset'|'ad';
type Result={kind:Kind;objectId:string;fields:Record<string,unknown>;omitted:string[]};
export function CampaignCopyInspection({accountId,campaignId,adsets,ads}:{accountId:string;campaignId:string;adsets:{id:string;name:string}[];ads:{id:string;name:string}[]}) {
 const [choice,setChoice]=useState(`campaign:${campaignId}`),[result,setResult]=useState<Result|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function inspect(){
  if(busy)return;const [kind,objectId]=choice.split(':');const c=new AbortController();request.current=c;setBusy(true);setResult(null);setError('');
  try{const res=await fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'campaignCopyInspect',accountId,campaignId,kind,objectId}),cache:'no-store',signal:c.signal});const body=await res.json();if(!res.ok)throw Error(body.error||'Không đọc được thiết lập.');if(!c.signal.aborted)setResult(body);}
  catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không đọc được thiết lập.');}finally{if(!c.signal.aborted)setBusy(false);}
 }
 return <section className="space-y-2 rounded border bg-white p-3"><h3 className="font-semibold">Kiểm tra một số thiết lập nguồn</h3>
 <label className="block">Đối tượng <select className="block max-w-full rounded border p-2" value={choice} disabled={busy} onChange={e=>{setChoice(e.target.value);setResult(null);setError('');}}><option value={`campaign:${campaignId}`}>Chiến dịch · {campaignId}</option><optgroup label="Nhóm">{adsets.map(a=><option key={a.id} value={`adset:${a.id}`}>{a.name} · {a.id}</option>)}</optgroup><optgroup label="Quảng cáo">{ads.map(a=><option key={a.id} value={`ad:${a.id}`}>{a.name} · {a.id}</option>)}</optgroup></select></label>
 <button type="button" onClick={inspect} disabled={busy} className="rounded border px-3 py-2 disabled:opacity-50">{busy?'Đang đọc…':'Đọc thiết lập đối tượng'}</button>{error&&<p role="alert" className="text-red-800">{error}</p>}
 {result&&<div><p className="font-semibold">Thông tin Meta trả về · {result.objectId}</p>{result.omitted.length>0&&<p role="alert" className="text-amber-800">Một số trường quá lớn hoặc không hợp lệ đã bị bỏ qua: {result.omitted.join(', ')}.</p>}<pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-2">{JSON.stringify(result.fields,null,2)}</pre></div>}
 <p className="text-xs text-slate-600">Chỉ đọc một số trường, giữ nguyên tên và đơn vị Meta (ngân sách có thể là đơn vị tiền nhỏ nhất); trường thiếu không có nghĩa là trống. Nội dung creative, toàn bộ thiết lập, khả năng sao chép và tính hợp lệ chưa được xác minh. Dữ liệu có thể thay đổi trên Meta.</p></section>;
}
