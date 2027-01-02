'use client';
import {useState} from 'react';
import {extraGoals,labels} from '@/lib/report-identity';
import type {Rules} from '@/lib/ops-analysis';
export function ExtraMetrics(){
 const [rules,setRules]=useState<Rules>({}),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
 async function call(mapping?:object){
  setBusy(true);setNote('');
  const day=new Date().toISOString().slice(0,10);
  try{
   for(const action of mapping?['metric','read']:['read']){
    const res=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,mapping,since:day,until:day})});
    const d=await res.json();if(!res.ok)throw Error(d.error);if(action==='read')setRules(d.rules);
   }
   if(mapping)setNote('Đã cập nhật KPI.');
  }catch(e){setNote(e instanceof Error?e.message:'Không tải được KPI.')}finally{setBusy(false)}
 }
 return <details className="pulse-panel ops space-y-3" onToggle={e=>{if(e.currentTarget.open)void call()}}>
 <summary>KPI bổ sung · Traffic, khách tiềm năng, tương tác, nhận biết và video</summary>
 <p>Đặt chi phí tối đa bằng VND cho mỗi kết quả. CPM tính trên 1.000 lượt hiển thị. KPI này áp dụng ở ba trang Theo dõi.</p>
 {Object.entries(rules).map(([p,set])=><div key={p}>{extraGoals.filter(g=>set[g]).map(g=><p key={g}>{p} · {labels[g]} · {set[g]?.target.toLocaleString('vi-VN')} ₫ · Chi tối thiểu {set[g]?.minSpend} · Kết quả tối thiểu {set[g]?.minResults}</p>)}</div>)}
 <form className="pulse-tools" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const product=String(f.get('product')).trim().toUpperCase();if(confirm('Áp dụng ngưỡng mới cho '+product+' trên mọi kỳ?'))void call({product,objective:f.get('objective'),target:Number(f.get('target')),minSpend:Number(f.get('minSpend')),minResults:Number(f.get('minResults'))})}}>
 <input required name="product" placeholder="Mã sản phẩm"/><select name="objective">{extraGoals.map(g=><option value={g} key={g}>{labels[g]}</option>)}</select>
 <input required type="number" min="1" name="target" placeholder="KPI tối đa ₫"/>
 <input required type="number" min="0" name="minSpend" placeholder="Chi tối thiểu ₫"/>
 <input required type="number" min="0" name="minResults" placeholder="Kết quả tối thiểu"/>
 <button disabled={busy}>Lưu KPI</button></form><p role="status">{note}</p></details>
}
