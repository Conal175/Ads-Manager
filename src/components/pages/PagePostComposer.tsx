'use client';
import {useEffect,useState} from 'react';

type Draft={id:string;message:string;created_at:string};
/** Draft storage and preview only. No request is sent to Meta. */
export function PagePostComposer({pageId,pageName}:{pageId:string;pageName:string}) {
 const [message,setMessage]=useState(''),[drafts,setDrafts]=useState<Draft[]>([]);
 const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[loadingDrafts,setLoadingDrafts]=useState(true),[status,setStatus]=useState('');
 async function request(body:object){const r=await fetch('/api/meta/page-drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Không thể xử lý nháp.');return d;}
 useEffect(()=>{let active=true;request({action:'list',pageId}).then(d=>{if(active)setDrafts(d.drafts);}).catch(e=>{if(active)setStatus(e instanceof Error?e.message:'Không thể tải nháp.');}).finally(()=>{if(active)setLoadingDrafts(false);});return()=>{active=false;};},[pageId]);
 async function save(){setBusy(true);setStatus('');try{const result=await request({action:'save',pageId,message});setDrafts(current=>[result.draft,...current].slice(0,20));setStatus('Đã lưu một bản nháp mới. Chưa đăng lên Meta.');}catch(e){setStatus(e instanceof Error?e.message:'Không thể lưu nháp.');}finally{setBusy(false);}}
 function openDraft(draft:Draft){if(message&&message!==draft.message&&!window.confirm('Thay nội dung đang soạn bằng bản nháp đã chọn? Nội dung chưa lưu sẽ mất.'))return;setMessage(draft.message);setPreview(false);setStatus('Đã mở bản nháp; chưa đăng lên Meta.');}
 return <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
  <div><h2 className="font-bold">Soạn bài viết văn bản</h2><p className="mt-1 text-sm text-slate-600">Lưu nháp chỉ lưu trong ứng dụng, không gửi Meta. Phần chưa lưu sẽ mất nếu tải lại hoặc đổi Trang. Chức năng đăng bài chưa kết nối.</p></div>
  <p className="text-sm">Trang đang chọn: <strong>{pageName}</strong> · {pageId}</p>
  <label htmlFor="page-post-message" className="block text-sm font-semibold">Nội dung bài viết</label>
  <textarea id="page-post-message" rows={6} value={message} disabled={busy} onChange={e=>{setMessage(e.target.value);setPreview(false);}} className="block w-full rounded-lg border p-3 text-sm" placeholder="Nhập nội dung bài viết" />
  <p className="text-xs text-slate-500">Tối đa 20.000 ký tự theo giới hạn của ứng dụng, không phải xác nhận giới hạn của Meta.</p>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={!message.trim()||busy} onClick={()=>setPreview(true)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Xem trước nội dung</button><button type="button" disabled={!message.trim()||busy||loadingDrafts} onClick={save} className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50">{busy?'Đang lưu…':loadingDrafts?'Đang tải nháp…':'Lưu bản nháp mới'}</button></div>
  {status&&<p role="status" className="text-sm text-slate-700">{status}</p>}
  {preview&&<div className="rounded-xl border bg-slate-50 p-4"><h3 className="text-sm font-semibold">Xem trước · {pageName}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{message}</p><p className="mt-3 text-xs text-slate-600">Chỉ mô phỏng nội dung văn bản, không đảm bảo giống giao diện Meta. Không có bài viết nào được tạo.</p></div>}
  <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-semibold">Nháp đã lưu của bạn ({drafts.length} bản gần nhất)</summary><div className="mt-3 space-y-2">{drafts.length===0?<p className="text-sm text-slate-500">Chưa có bản nháp hoặc chưa tải được danh sách.</p>:drafts.map(d=><div key={d.id} className="rounded border p-2 text-sm"><p className="whitespace-pre-wrap break-words line-clamp-2">{d.message}</p><p className="mt-1 text-xs text-slate-500">{new Date(d.created_at).toLocaleString('vi-VN')}</p><button type="button" disabled={busy} onClick={()=>openDraft(d)} className="mt-2 text-indigo-700 underline disabled:opacity-50">Mở bản nháp</button></div>)}</div></details>
 </section>;
}
