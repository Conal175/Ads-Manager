import {useState} from 'react';
import {Panel,Ranges} from './Panels';
import type {Row} from '@/lib/meta-report';

type Values=Record<string,string>;
type Props={
 rows:Row[];names:Record<string,string>;account:string;pick:(id:string)=>void;
 goal:string;choose:(s:string)=>void;delivery:string;status:(s:string)=>void;
 action?:string;actions?:string[];suggest?:(s:string)=>void;
 product:string;range:Values;apply:(product:string,range:Values)=>void;
 extra:boolean;reset:()=>void;
};
export function QuickFilters(p:Props){
 const [draft,set]=useState<Values|null>(null);
 const accounts=new Map<string,string>();
 for(const r of p.rows)accounts.set(r.account,r.accountName||p.names[r.account]||r.account);
 const options=(values:string[])=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi')).map(v=><option key={v} value={v}>{v}</option>);
 const fields=['spend','results','value'];
 const count=Number(!!p.product)+fields.filter(k=>p.range['a'+k]||p.range['b'+k]).length;
 const invalid=draft&&fields.some(k=>+draft['a'+k]<0||+draft['b'+k]<0||(draft['a'+k]&&draft['b'+k]&&+draft['a'+k]>+draft['b'+k]));
 return <>
 <select aria-label="Tài khoản" value={p.account} onChange={e=>p.pick(e.target.value)} title={accounts.get(p.account)||'Tất cả tài khoản'}>
 <option value="">Tất cả tài khoản</option>{[...accounts].map(([id,name])=><option key={id} value={id}>{name===id?id:name+' · '+id}</option>)}</select>
 <select aria-label="Loại kết quả" value={p.goal} onChange={e=>p.choose(e.target.value)}><option value="">Loại kết quả</option>{options(p.rows.map(r=>r.objective||'Chưa xác định'))}</select>
 <select aria-label="Trạng thái" value={p.delivery} onChange={e=>p.status(e.target.value)}><option value="">Trạng thái</option><option value="ACTIVE">Đang bật</option><option value="PAUSED">Tạm dừng</option></select>
 {p.suggest&&<select aria-label="Đề xuất" value={p.action} onChange={e=>p.suggest?.(e.target.value)}><option value="">Đề xuất</option>{options(p.actions||[])}</select>}
 <button onClick={()=>set({...p.range,product:p.product})}>Bộ lọc{count?' ('+count+')':''}</button>
 {!!(p.extra||count||p.account||p.goal||p.delivery||p.action)&&<button onClick={p.reset}>Xóa lọc</button>}
 {draft&&<Panel title="Bộ lọc nâng cao" close={()=>set(null)}>
 <label>Sản phẩm<select value={draft.product||''} onChange={e=>set({...draft,product:e.target.value})}><option value="">Tất cả sản phẩm</option>{options(p.rows.map(r=>r.product))}</select></label>
 <Ranges values={draft} change={set}/>
 {invalid&&<small role="alert">Nhập số không âm và bảo đảm giá trị từ không lớn hơn giá trị đến.</small>}
 <div className="sync-buttons"><button onClick={()=>{p.apply('',{});set(null)}}>Xóa lọc</button>
 <button disabled={!!invalid} className="pulse-primary" onClick={()=>{const {product,...range}=draft;p.apply(product||'',range);set(null)}}>Áp dụng</button></div>
 </Panel>}
 </>
}
