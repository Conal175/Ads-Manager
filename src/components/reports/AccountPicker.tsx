import {useEffect,useState} from 'react';
export type Account={id:string;name:string;status?:number;zone?:string};
export function AccountPicker({items,selected,onChange,reload,uid,loading}:{items:Account[];selected:string[];onChange:(ids:string[])=>void;reload:()=>void;uid:string;loading:boolean}){
 const [q,query]=useState(''),[active,filter]=useState(false);
 const [groups,set]=useState<{name:string;ids:string[]}[]>([]);
 const storage='ads-groups:'+uid;
 useEffect(()=>{try{set(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{}},[storage]);
 function persist(next:typeof groups){set(next);try{preference(storage,JSON.stringify(next))}catch{}}
 const shown=items.filter(a=>(!active||a.status===1)&&(a.name+' '+a.id).toLowerCase().includes(q.trim().toLowerCase()));
 return <details className="account-menu" onToggle={e=>{if(e.currentTarget.open&&!items.some(a=>a.status!==undefined)&&!loading)reload()}}>
 <summary>{selected.length?'Đã chọn '+selected.length+' tài khoản':'Chọn tài khoản'} ▾</summary>
 <section className="pulse-panel space-y-3">
 <div className="pulse-tools"><input type="search" placeholder="Tên hoặc ID" value={q} onChange={e=>query(e.target.value)}/><button disabled={loading} onClick={reload}>{loading?'Đang tải…':'Làm mới danh sách'}</button></div>
 <div className="pulse-tools"><button onClick={()=>onChange([...new Set([...selected,...shown.map(a=>a.id)])])}>Chọn tất cả ({shown.length})</button><button onClick={()=>onChange([])}>Bỏ chọn</button><label><input type="checkbox" checked={active} onChange={e=>filter(e.target.checked)}/> Đang hoạt động</label></div>
 <div className="account-list">{shown.map(a=><label key={a.id}><input type="checkbox" checked={selected.includes(a.id)} onChange={e=>onChange(e.target.checked?[...selected,a.id]:selected.filter(id=>id!==a.id))}/><span>{a.name}<br/><small>{a.id} · {a.zone}</small></span><small>{a.status===1?'Hoạt động':a.status===2?'Vô hiệu hóa':a.status?'Trạng thái '+a.status:'Chưa rõ'}</small></label>)}</div>
 <div className="pulse-tools">{groups.map(g=><span key={g.name}><button onClick={()=>onChange(g.ids.filter(id=>items.some(a=>a.id===id)))}>{g.name}</button><button aria-label={'Xóa nhóm '+g.name} onClick={()=>persist(groups.filter(x=>x.name!==g.name))}>×</button></span>)}
 <button disabled={!selected.length} onClick={()=>{const name=prompt('Tên nhóm tài khoản')?.trim();if(name)persist([...groups.filter(x=>x.name!==name),{name,ids:selected}])}}>Lưu nhóm</button>
 <button onClick={e=>e.currentTarget.closest('details')!.open=false}>Xong</button></div>
 </section></details>
}

import {preference} from "@/lib/report-device";
