'use client';
import {useEffect,useRef,useState} from 'react';
import {groupRows} from '@/lib/report-tree';
import {suggestion,type Row} from '@/lib/meta-report';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
import './ad-table.css';

const fmt=(n:number|null)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const key=(r:Row)=>r.account+':'+r.id;
type Props={
 rows:Row[]; old:Map<string,Row>; video:boolean; account:string; names:Record<string,string>;
 decided:(r:Row)=>string|undefined; save:(r:Row,decision:string)=>void;
};
function short(r:Row,previous?:Row){
 if(!suggestion(r,previous))return '';
 if(!r.objective)return 'Thiếu mục tiêu';
 if(r.results===null)return 'Thiếu số liệu';
 if(r.results===0)return '0 kết quả';
 return 'Giá tăng';
}
export function AdTable({rows,old,video,account,names,decided,save}:Props){
 const [page,go]=useState(0),[selected,select]=useState('');
 const [sort,order]=useState<{field:'spend'|'results'|'value'|'linkCtr'|'views'|'thruplay';dir:number}>({field:'spend',dir:-1});
 const dialog=useRef<HTMLDialogElement>(null);
 const active=rows.find(r=>key(r)===selected);
 useEffect(()=>{if(active)dialog.current?.showModal()},[active]);
 const [expanded,expand]=useState<Set<string>>(new Set());
 const roots=groupRows(rows,0);
 const sorted=<T extends Pick<Row,'spend'|'results'|'value'|'linkCtr'|'views'|'thruplay'>>(items:T[])=>items.slice().sort((a,b)=>{
  const x=a[sort.field],y=b[sort.field];
  return x===null?Number(y!==null):y===null?-1:(x-y)*sort.dir;
 });
 const last=Math.max(0,Math.ceil(roots.length/25)-1),index=Math.min(last,page);
 function heading(field:typeof sort.field,title:string){
  return <th aria-sort={sort.field!==field?'none':sort.dir===1?'ascending':'descending'}>
   <button onClick={()=>{order({field,dir:sort.field===field?-sort.dir:-1});go(0)}}>{title}{sort.field===field?(sort.dir===1?' ↑':' ↓'):''}</button></th>;
 }
 function cells(r:ReturnType<typeof groupRows>[number]|Row,tip:string){
  return <><td>{r.objective||'—'}</td>
 <td>{fmt(r.spend)} {r.currency==='VND'?'₫':r.currency}</td>
 <td>{fmt(video?r.views:r.results)}</td><td>{fmt(video?r.thruplay:r.value)}</td>
 <td>{r.linkCtr===null?'—':fmt(r.linkCtr)+'%'}</td><td><span className={tip==='Giá tăng'||tip==='0 kết quả'?'ad-alert':''}>{tip||'—'}</span></td></>;
 }
 function branch(g:ReturnType<typeof groupRows>[number],level:0|1):React.ReactNode{
  const open=expanded.has(g.id);
  const toggle=()=>expand(prev=>{const next=new Set(prev);if(open)next.delete(g.id);else next.add(g.id);return next});
  const alerts=g.items.filter(r=>(!decided(r)||decided(r)==='Mở lại')&&suggestion(r,old.get(key(r)))).length;
  return [<tr key={g.id} className={level?'set-row':'campaign-row'} onClick={toggle}>
   <td><button aria-expanded={open} className="ad-title" title={g.name}>{open?'▾':'▸'} {g.name|| (level?'Nhóm':'Chiến dịch')} · {g.items.length} bài</button></td>
   {cells(g,alerts?alerts+' bài':'')}</tr>,
   open&&(level===0?sorted(groupRows(g.items,1)).map(child=>branch(child,1)):sorted(g.items).map(r=>{
    const id=key(r),state=decided(r);
    return <tr key={id} className="leaf-row" onClick={()=>select(id)}>
     <td><button className="ad-title" title={r.name}>{r.name||r.id}</button></td>
     {cells(r,state&&state!=='Mở lại'?state:short(r,old.get(id)))}</tr>
   }))];
 }
 const previous=active&&old.get(selected);
 return <section className="ad-grid">
 <div className="ad-scroll"><table aria-label="Hiệu quả quảng cáo">
 <thead><tr><th>Chiến dịch / Nhóm / Quảng cáo</th><th>Loại kết quả</th>{heading('spend','Chi tiêu')}
 {video?<>{heading('views','Xem 3 giây')}{heading('thruplay','ThruPlay')}</>:<>{heading('results','Kết quả')}{heading('value','Giá / KQ')}</>}
 {heading('linkCtr','CTR')}<th>Đề xuất</th></tr></thead>
 <tbody>{sorted(roots).slice(index*25,index*25+25).map(g=>branch(g,0))}</tbody></table></div>
 <footer><span>{index*25+1}–{Math.min(roots.length,(index+1)*25)} / {roots.length} chiến dịch · {rows.length} bài</span>
 <button aria-label="Trang trước" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={17}/></button>
 <button aria-label="Trang sau" disabled={index===last} onClick={()=>go(index+1)}><ChevronRight size={17}/></button></footer>
 {active&&<dialog ref={dialog} aria-label="Chi tiết quảng cáo" onClose={()=>select('')} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
 <article><header><h2>{active.name}</h2><button aria-label="Đóng" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
 <p>{active.campaign} / {active.set}</p><small>TK {names[active.account]||active.accountName} · {active.account} · ID {active.id} · {active.currency}</small>
 {(suggestion(active,previous)||decided(active))&&<aside>
 <b>{suggestion(active,previous)||decided(active)}</b>
 {previous&&previous.currency===active.currency&&previous.objective===active.objective&&previous.value!==null&&<p>Giá / KQ kỳ trước → hiện tại · {fmt(previous.value)} → {fmt(active.value)}</p>}
 <div className="pulse-tools">{(decided(active)&&decided(active)!=='Mở lại'?['Mở lại']:['Đã xử lý','Bỏ qua']).map(d=><button key={d} onClick={()=>{dialog.current?.close();save(active,d)}}>{d}</button>)}</div></aside>}
 <p>{active.objective||'Chưa xác định'} · {active.source} {active.indicator}</p><dl>{Object.entries({'Chi tiêu':active.spend,'Kết quả':active.results,'Giá / KQ':active.value,'Hiển thị':active.impressions,'Tiếp cận':active.reach,'Tần suất':active.frequency,'CPM':active.cpm,'Nhấp liên kết':active.linkClicks,'CPC':active.linkCpc,'CTR (%)':active.linkCtr,'Xem trang đích':active.landing,'Hội thoại':active.messages,'Mua hàng':active.purchases,'Đăng ký':active.registrations,'Lead':active.leads,'Tương tác':active.engagement}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></div>)}</dl>
 {(video||active.videoId||active.views!==null)&&<details open={video}><summary>Video · {active.videoId||active.code}</summary>
 <p>3 giây {fmt(active.views)} · ThruPlay {fmt(active.thruplay)}</p>
 <p>{active.watched.map((v,i)=>[25,50,75,95][i]+'% · '+fmt(v)).join(' / ')}</p>
 {active.file&&/^[\w-]+$/.test(active.file)&&<a href={'https://drive.google.com/file/d/'+active.file+'/view'}>Xem trên Drive</a>}</details>}
 <details><summary>Thiết lập Meta</summary>{[active.campaignGoal,active.opt,active.event].filter(Boolean).join(' / ')||'—'}</details>
 </article></dialog>}
 </section>;
}
