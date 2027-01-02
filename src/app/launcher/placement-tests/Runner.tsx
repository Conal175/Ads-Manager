'use client';
import {useRef,useState} from 'react';
import {cases as base,extended} from '@/lib/placement-cases';
import {describeMeta} from '@/lib/launcher-diagnostics';
export default function Runner({first,second,extra=false}:{first:string;second:string;extra?:boolean}){
 const cases=extra?extended:base;
 const started=useRef(false);
 const [items,setItems]=useState<string[]>([]),[status,setStatus]=useState('');
 async function start(){
  if(started.current)return;
  started.current=true;
  const run=crypto.randomUUID();
  try{
   for(let n=1;n<=cases.length;n++){
    setStatus('Đang kiểm tra '+n+'/14');
    const r=await fetch('/api/launcher/placement-tests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({first,second,n,run,suite:extra?'extra':'base'})});
    const {result,error}=await r.json();
    if(!r.ok||!result){setStatus(error||'Lỗi kiểm tra');return}
    const label=result.status==='valid'?'Hợp lệ':(result.status==='rejected'?'Từ chối':'Chưa xác định')+' · '+describeMeta(result.detail);
    setItems(old=>[...old,label]);
    if(result.status==='unknown'||result.detail?.code===190){setStatus('Tạm dừng để đối chiếu');return}
   }
   setStatus('Hoàn tất 14/14 · '+run);
  }catch{setStatus('Mất kết nối. Đối chiếu nhật ký trước khi chạy lại.')}
 }
 return <div className="space-y-3">
  <button className="bg-teal-700 text-white rounded-lg px-4 py-2 disabled:opacity-50" type="button" disabled={!!status} onClick={start}>{extra?'Kiểm tra 14 vị trí mở rộng':'Kiểm tra 14 cấu hình'} · Không tạo</button>
  <p role="status">{status}</p>
  {cases.map((label,i)=><div key={label} className="border-t py-2 flex gap-4 flex-wrap">
    <span>{extra?"E":"T"}{String(i+1).padStart(2,'0')} · {label}</span><strong>{items[i]||'Chờ'}</strong>
  </div>)}
 </div>
}
