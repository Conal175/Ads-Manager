'use client';
import {useState} from 'react';
export function DailyTrend({account,since,until}:{account:string;since:string;until:string}){
 const [rows,setRows]=useState<Record<string,string>[]>([]),[note,setNote]=useState(''),[metric,setMetric]=useState('spend');
 async function load(){
  setNote('Đang tải…');
  try{
   const response=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'dimension',dimension:'daily',account,since,until})});
   const data=await response.json();if(!response.ok)throw Error();
   setRows(data.rows);setNote(data.rows.length?'':'Không có số liệu ngày.')
  }catch{setNote('Chưa tải được số liệu theo ngày.')}
 }
 const max=Math.max(1,...rows.map(r=>Number(r[metric]||0)));
 return <section className="pulse-panel space-y-3">
 <div className="pulse-tools"><h2>Xu hướng toàn tài khoản</h2>
 <select aria-label="Chỉ số xu hướng" value={metric} onChange={e=>setMetric(e.target.value)}><option value="spend">Chi tiêu</option><option value="inline_link_clicks">Lượt nhấp liên kết</option><option value="impressions">Lượt hiển thị</option></select>
 <button disabled={!account||note==='Đang tải…'} onClick={load}>Tải biểu đồ ngày</button></div>
 <p>{!account?'Chọn một TKQC để xem dữ liệu theo ngày.':note||'Toàn tài khoản, không áp dụng bộ lọc sản phẩm.'}</p>
 {rows.length>0&&<div className="flex gap-2 overflow-auto">{rows.map(r=><div key={r.date_start} className="flex min-w-20 flex-1 flex-col items-center justify-end gap-1 text-xs">
 <b>{r[metric]?Number(r[metric]).toLocaleString('vi-VN'):'—'}</b>
 <div className="w-9 rounded-t bg-teal-600" style={{height:120*Number(r[metric]||0)/max}}/>{r.date_start.slice(5)}</div>)}</div>}
 </section>
}
