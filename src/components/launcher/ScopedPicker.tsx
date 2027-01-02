'use client';
import React,{useEffect,useRef,useState} from 'react';
import type {Resource,ResourceKind} from '@/lib/launcher-resources';

export function ScopedPicker({kind,account='',page='',label,selected,onSelect}:{
 kind:ResourceKind;account?:string;page?:string;label:string;selected?:Resource;onSelect:(item?:Resource)=>void
}){
 const [items,setItems]=useState<Resource[]>([]);
 const [after,setAfter]=useState<string>();
 const [busy,setBusy]=useState(false);
 const [note,setNote]=useState('');
 const [query,setQuery]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 useEffect(()=>{
  if(kind!=='flows'&&kind!=='forms')return;
  const timer=setTimeout(()=>void load(),200);
  return()=>clearTimeout(timer);
 },[kind,page,account]);

 async function load(cursor?:string){
  if(pending.current)return;
  const controller=new AbortController();pending.current=controller;
  setBusy(true);setNote('');
  try{
   const response=await fetch('/api/launcher/meta-snapshots',{method:'POST',cache:'no-store',signal:controller.signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,scopeId:account||page,pageId:page,refresh:true,after:cursor})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Không tải được dữ liệu Meta.');
   if(controller.signal.aborted)return;
   const next:Resource[]=data.items.filter((x:Resource)=>x.kind===kind&&x.account===account&&x.page===page);
   const list=[...new Map([...(cursor?items:[]),...next].map(x=>[x.id,x])).values()];

   setItems(list);setAfter(data.after);setQuery('');
   setNote(data.truncated?'Danh sách chưa đầy đủ.':!list.length?data.after?'Chưa thấy trong đợt này. Hãy tải tiếp.':kind==='flows'?'API welcome_message_flows chưa trả về luồng cho Trang này. Mẫu đã lưu trong Ads Manager có thể không có trong API.':'Không tìm thấy mục phù hợp.':
    selected&&!data.after&&!list.some(x=>x.id===selected.id)?'Không tìm thấy mục đã chọn. Hãy kiểm tra lại.':'');
  }catch(e){if(!controller.signal.aborted)setNote(e instanceof Error?e.message:'Không tải được dữ liệu.');}
  finally{pending.current=null;setBusy(false);}
 }
 const matches=items.filter(x=>(x.name+' '+x.id).toLowerCase().includes(query.toLowerCase()));
 return <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{label}</span>
   <button type="button" disabled={busy} onClick={()=>load()} className="font-semibold text-blue-700">{busy?'Đang tải…':items.length?'Làm mới':'Tải từ Meta'}</button></div>
  {items.length>8&&<input type="search" aria-label={'Tìm '+label} placeholder="Tìm theo tên hoặc ID" value={query} onChange={e=>setQuery(e.target.value)} className="mt-2 w-full rounded border px-2"/>}
  {(!!items.length||selected||kind==="flows")&&<select className="mt-2 w-full rounded-lg border bg-white px-2" aria-label={label} disabled={busy} value={selected?.id||''} onChange={e=>onSelect(items.find(x=>x.id===e.target.value))}>
   <option value="">Không sử dụng</option>
   {selected&&!matches.some(x=>x.id===selected.id)&&<option value={selected.id}>{selected.name} · đã chọn</option>}
   {matches.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}
  </select>}
  {after&&<button type="button" className="mt-2 text-blue-700" disabled={busy} onClick={()=>load(after)}>Tải thêm</button>}
  {note&&<p role="status" className="mt-1 text-xs text-amber-800">{note}</p>}
  {selected&&items.find(x=>x.id===selected.id)?.text&&<details><summary>Xem lời chào</summary><p className="whitespace-pre-wrap">{items.find(x=>x.id===selected.id)?.text}</p></details>}
 </div>;
}
