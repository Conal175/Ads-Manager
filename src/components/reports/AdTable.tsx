'use client';
import {useEffect,useRef,useState} from 'react';
import {campaigns,suggestion,type Row} from '@/lib/meta-report';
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
 const ordered=rows.slice().sort((a,b)=>{
  const x=a[sort.field],y=b[sort.field];
  return x===null?Number(y!==null):y===null?-1:(x-y)*sort.dir;
 });
 const last=Math.max(0,Math.ceil(rows.length/25)-1),index=Math.min(last,page);
 function heading(field:typeof sort.field,title:string){
  return <th aria-sort={sort.field!==field?'none':sort.dir===1?'ascending':'descending'}>
   <button onClick={()=>{order({field,dir:sort.field===field?-sort.dir:-1});go(0)}}>{title}{sort.field===field?(sort.dir===1?' ↑':' ↓'):''}</button></th>;
 }
 const previous=active&&old.get(selected);
 return <section className="ad-grid">
 <div className="ad-scroll"><table aria-label="Hiệu quả quảng cáo">
 <thead><tr><th>Quảng cáo</th>{!account&&<th>Tài khoản</th>}<th>Loại kết quả</th>{heading('spend','Chi tiêu')}
 {video?<>{heading('views','Xem 3 giây')}{heading('thruplay','ThruPlay')}</>:<>{heading('results','Kết quả')}{heading('value','Giá / KQ')}</>}
 {heading('linkCtr','CTR')}<th>Đề xuất</th></tr></thead>
 <tbody>{ordered.slice(index*25,index*25+25).map(r=>{
 const id=key(r),state=decided(r),tip=state&&state!=='Mở lại'?state:short(r,old.get(id));
 return <tr key={id} onClick={()=>select(id)}>
 <td><button className="ad-title" title={r.name} onClick={()=>select(id)}>{r.name||r.id}</button></td>
 {!account&&<td className="ad-account" title={r.account}>{names[r.account]||r.account}</td>}
 <td>{r.objective||campaigns[r.campaignGoal]||'—'}</td>
 <td>{fmt(r.spend)} {r.currency==='VND'?'₫':r.currency}</td>
 <td>{fmt(video?r.views:r.results)}</td><td>{fmt(video?r.thruplay:r.value)}</td>
 <td>{r.linkCtr===null?'—':fmt(r.linkCtr)+'%'}</td><td><span className={tip==='Giá tăng'||tip==='0 kết quả'?'ad-alert':''}>{tip||'—'}</span></td></tr>
 })}</tbody></table></div>
 <footer><span>{index*25+1}–{Math.min(rows.length,(index+1)*25)} / {rows.length} quảng cáo</span>
 <button aria-label="Trang trước" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={17}/></button>
 <button aria-label="Trang sau" disabled={index===last} onClick={()=>go(index+1)}><ChevronRight size={17}/></button></footer>
 {active&&<dialog ref={dialog} aria-label="Chi tiết quảng cáo" onClose={()=>select('')} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
 <article><header><h2>{active.name}</h2><button aria-label="Đóng" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
 <p>{active.campaign} / {active.set}</p><small>TK {active.account} · ID {active.id} · {active.currency}</small>
 {(suggestion(active,previous)||decided(active))&&<aside>
 <b>{suggestion(active,previous)||decided(active)}</b>
 {previous&&previous.currency===active.currency&&previous.objective===active.objective&&previous.value!==null&&<p>Giá / KQ kỳ trước → hiện tại · {fmt(previous.value)} → {fmt(active.value)}</p>}
 <div className="pulse-tools">{(decided(active)&&decided(active)!=='Mở lại'?['Mở lại']:['Đã xử lý','Bỏ qua']).map(d=><button key={d} onClick={()=>{dialog.current?.close();save(active,d)}}>{d}</button>)}</div></aside>}
 <dl>{Object.entries({'Chi tiêu':active.spend,'Kết quả':active.results,'Giá / KQ':active.value,'Hiển thị':active.impressions,'Tiếp cận':active.reach,'Tần suất':active.frequency,'CPM':active.cpm,'Nhấp liên kết':active.linkClicks,'CPC':active.linkCpc,'CTR (%)':active.linkCtr,'Xem trang đích':active.landing,'Hội thoại':active.messages,'Mua hàng':active.purchases,'Đăng ký':active.registrations,'Lead':active.leads,'Tương tác':active.engagement}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></div>)}</dl>
 {(video||active.videoId||active.views!==null)&&<details open={video}><summary>Video · {active.videoId||active.code}</summary>
 <p>3 giây {fmt(active.views)} · ThruPlay {fmt(active.thruplay)}</p>
 <p>{active.watched.map((v,i)=>[25,50,75,95][i]+'% · '+fmt(v)).join(' / ')}</p>
 {active.file&&/^[\w-]+$/.test(active.file)&&<a href={'https://drive.google.com/file/d/'+active.file+'/view'}>Xem trên Drive</a>}</details>}
 <details><summary>Thiết lập Meta</summary>{[active.campaignGoal,active.opt,active.event].filter(Boolean).join(' / ')||'—'}</details>
 </article></dialog>}
 </section>;
}
