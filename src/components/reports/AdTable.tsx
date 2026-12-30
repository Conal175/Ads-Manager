'use client';
import {mediaUrl,formatOf} from '@/lib/report-media';
import {deliveryLabel,target} from '@/lib/live-delivery';
import {useSwitches} from './LiveControls';
import {Panel,Popup} from './Panels';
import {useEffect,useRef,useState} from 'react';
import {grades} from '@/lib/campaign-advice';
import {groupRows,resultTotals} from '@/lib/report-tree';
import {suggestion,type Row} from '@/lib/meta-report';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
import './ad-table.css';

const fmt=(n:string|number|null)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const key=(r:Row)=>r.account+':'+r.id;
function PostLink({r}:{r:Row}){
 const match=/^(\d+)_(\d+)$/.exec(r.postId||'');
 const href=match?'https://www.facebook.com/'+match[1]+'/posts/'+match[2]:'https://adsmanager.facebook.com/adsmanager/manage/ads?act='+encodeURIComponent(r.account)+'&selected_ad_ids='+encodeURIComponent(r.id);
 return <a href={href} target="_blank" rel="noopener noreferrer" title={match?'Mở bài viết Facebook':'Meta chưa trả ID bài viết. Mở quảng cáo trong Ads Manager'} onClick={e=>e.stopPropagation()} className="text-teal-300">{match?'Bài viết':'Ads Manager'} ↗</a>
}
type Props={
 advice?:(r:Row,level:number)=>{grade:string;tip:string;why:string;detail?:()=>void};

 rows:Row[]; old:Map<string,Row>; video:boolean; uid:string;focused:string;focus:(id:string)=>void; names:Record<string,string>;
 decided:(r:Row)=>string|undefined; save:(r:Row,decision:string)=>void;
};
function short(r:Row,previous?:Row){
 if(!suggestion(r,previous))return '';
 if(!r.objective)return 'Thiếu mục tiêu';
 if(r.results===null)return 'Thiếu số liệu';
 if(r.results===0)return '0 kết quả';
 return 'Giá tăng';
}
import {stats} from '@/lib/report-stats';
const labels={name:'Tên',objective:'Loại kết quả',spend:'Chi tiêu',results:'Kết quả',value:'Giá / KQ',ctr:'CTR %',cpc:'CPC',cpm:'CPM',cr:'KQ / nhấp %',clicks:'Nhấp',impressions:'Hiển thị',reach:'Tiếp cận',frequency:'Tần suất',views:'Xem 3s',hook:'Hook %',retention:'75% / 3s %',p25:'25%',p50:'50%',p75:'75%',p95:'95%',thruplay:'ThruPlay',messages:'Hội thoại',registrations:'Đăng ký',purchases:'Mua hàng',messCost:'Giá / tin',regCost:'Giá / đăng ký',buyCost:'Giá / mua',landing:'Trang đích',roas:'ROAS',tip:'Đề xuất',grade:'Đánh giá',delivery:'Trạng thái',control:'Bật/tắt',post:'Nội dung'};
type Col=keyof typeof labels;
const presets:Record<string,Col[]>={
 'Tổng hợp':['name','objective','spend','results','value','cpm','ctr','cpc','tip'],
 'Tin nhắn':['name','spend','messages','messCost','ctr','cpc','frequency'],
 'Chuyển đổi':['name','spend','registrations','purchases','value','cr','landing','roas'],
 'Video':['name','spend','views','hook','p25','p50','p75','p95','thruplay','retention'],
 'Phân phối':['name','spend','reach','impressions','frequency','cpm']};
type Layout={cols:Col[];widths:Partial<Record<Col,number>>;pin:boolean;sets:Record<string,Col[]>};
export function AdTable({advice,rows:sourceRows,old,video,uid,names,decided,save,focused:selected,focus:select}:Props){
 const switches=useSwitches();
 const [objective,setObjective]=useState('');
 const resultType=(r:Row)=>r.objective||'Chưa xác định';
 const options=[...new Set(sourceRows.map(resultType))].sort((a,b)=>a.localeCompare(b,'vi'));
 const rows=objective?sourceRows.filter(r=>resultType(r)===objective):sourceRows;
 const accountNames={...names};
 for(const row of sourceRows)if(row.accountName&&row.accountName!==row.account)accountNames[row.account]=row.accountName;
 const [reason,explain]=useState<{name:string;grade:string;why:string}|null>(null);
 const [page,go]=useState(0),[view,choose]=useState('tree');
 const storage=(advice?'advice-layout-1:':'report-layout-2:')+uid+':'+video;
 const initial:Layout={cols:advice?['name','delivery','objective','spend','results','value','grade','tip','control','post']:presets[video?'Video':'Tổng hợp'],widths:{},pin:true,sets:{}};
 useEffect(()=>{try{choose(localStorage.getItem(storage+':level')||'tree')}catch{}},[storage]);
 const [layout,set]=useState<Layout>(()=>{try{return JSON.parse(localStorage.getItem(storage)||'null')||initial}catch{return initial}});
 const {widths,pin,sets}=layout;
 const cols:Col[]=['control','name','post','delivery',...layout.cols.filter(c=>!['control','name','post','delivery'].includes(c))];
 const [preview,viewAd]=useState<Row|null>(null);
 const [dragging,drag]=useState(false);
 useEffect(()=>{if(dragging)return;const timer=setTimeout(()=>{try{preference(storage,JSON.stringify(layout))}catch{}},100);return()=>clearTimeout(timer)},[layout,storage,dragging]);
 const [sort,order]=useState<{field:Col;dir:number}>({field:'spend',dir:-1});
 const [expanded,expand]=useState<Set<string>>(()=>{try{return new Set(JSON.parse(sessionStorage.getItem(storage+':open')||'[]'))}catch{return new Set()}});
 const scroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{try{sessionStorage.setItem(storage+':open',JSON.stringify([...expanded]))}catch{}},[storage,expanded]);
 useEffect(()=>{try{
  const [x,y]=JSON.parse(sessionStorage.getItem(storage+':scroll')||'[0,0]');
  scroll.current?.scrollTo(x,y)
 }catch{}},[storage]);
 const dialog=useRef<HTMLDialogElement>(null);
 const active=rows.find(r=>key(r)===selected);
 useEffect(()=>{if(active&&!dialog.current?.open)dialog.current?.showModal()},[active]);
 const previous=active&&old.get(selected);
 type Group=ReturnType<typeof groupRows>[number];
 function make(items:Row[],group?:Group,level=2){
  const r=items[0],id=group?.id||key(r),state=decided(r);
  const alerts=group?items.filter(x=>(!decided(x)||decided(x)==='Mở lại')&&suggestion(x,old.get(key(x)))).length:0;
  const tip=group?(alerts?alerts+' bài':''):state&&state!=='Mở lại'?state:short(r,old.get(id));
  const rec=advice?.(r,level);
  return {id,group,items,rec,target:target(r,level),cells:{...stats(items,group),name:group?.name||r.name||r.id,tip:rec?.tip??tip,grade:rec?.grade||'',delivery:deliveryLabel(r,level),control:'',post:group?'':r.postId||r.id}};
 }
 type Node=ReturnType<typeof make>;
 const sorted=(nodes:Node[])=>nodes.sort((a,b)=>{
  const x=a.cells[sort.field],y=b.cells[sort.field];
  return x===null?Number(y!==null):y===null?-1:sort.dir*(typeof x==='number'?x-Number(y):x.localeCompare(String(y),'vi'));
 });
 const groups=(list:Row[],level:0|1)=>sorted(groupRows(list,level).map(g=>make(g.items,g,level)));
 const leaves=(list:Row[])=>sorted(list.map(r=>make([r])));
 const roots=view==='ads'?leaves(rows):groups(rows,view==='sets'?1:0);
 const last=Math.max(0,Math.ceil(roots.length/25)-1),index=Math.min(last,page);
 const width=(c:Col)=>c==='control'?84:widths[c]??(c==='post'?152:c==='name'?350:c==='grade'||c==='tip'||c==='delivery'?162:c==='objective'?165:128);
 function resize(c:Col,n:number){set(l=>({...l,widths:{...l.widths,[c]:Math.max(82,Math.min(900,n))}}))}
 function move(c:Col,to:Col){
  if(['control','delivery'].includes(c)||['control','delivery'].includes(to)||c==='post'||to==='post'||c===to||!cols.includes(c)||c==='name'||to==='name')return;
  const next=cols.filter(k=>k!==c);next.splice(cols.indexOf(to),0,c);set({...layout,cols:next});
 }
 function render(n:Node,depth:number):React.ReactNode{
  const {id,group,items,cells}=n,open=expanded.has(id),can=!!group&&view==='tree';
  const partial=group?group.partial:items[0].partialResults;
  function click(){
   if(!group){select(id);return}
   if(!can)n.rec?.detail?.();
   if(can)expand(p=>{const next=new Set(p);if(open)next.delete(id);else next.add(id);return next});
  }
  return [<tr key={id} className={depth===0?'campaign-row':depth===1?'set-row':'leaf-row'} onClick={click}>
   {cols.map(c=><td key={c} title={String(cells[c]??'—')}>{c==='name'?<button className="ad-title" aria-expanded={can?open:undefined}>{can?open?'▾ ':'▸ ':''}{cells.name}</button>:
    c==='control'?switches.cell(n.target):
    c==='post'?(!group&&<Mini r={items[0]} open={()=>viewAd(items[0])}/>):
    c==='grade'&&n.rec?<button className={'grade'+grades.indexOf(cells.grade)} title={n.rec.why} aria-label={cells.grade+' · '+n.rec.why} onClick={e=>{e.stopPropagation();if(n.rec?.detail)n.rec.detail();else if(n.rec)explain({name:cells.name,grade:cells.grade,why:n.rec.why})}}>{cells.grade}</button>:
    partial&&(c==='results'||c==='value')&&cells[c]!=null?<span title={partialHint}>{fmt(cells[c])}*</span>:
    c==='spend'?fmt(cells.spend)+' '+items[0].currency:fmt(cells[c])}</td>)}</tr>,
   open&&can&&(depth===0?groups(items,1):leaves(items)).map(x=>render(x,depth+1))];
 }
 const partialHint='Tạm tính trên toàn bộ chi tiêu và số kết quả đã ghi nhận. Một số bài hoặc ngày thiếu kết quả.';
 const totals=resultTotals(rows);
 const multiple=totals.length>1;
 const total={...stats(rows),...(multiple?{results:null,value:null}:{results:totals[0]?.results??null,value:totals[0]?.value??null}),name:'Tổng · '+rows.length+' bài',tip:'',control:'',post:'',grade:'',delivery:''};
 return <section className="ad-grid">
 {reason&&<Panel title={reason.name} close={()=>explain(null)}><strong className={'grade'+grades.indexOf(reason.grade)}>{reason.grade}</strong><p>{reason.why}</p></Panel>}
 <div className="pulse-tools table-actions p-3">
 <select aria-label="Cấp hiển thị" value={view} onChange={e=>{switches.clear();choose(e.target.value);go(0);try{preference(storage+':level',e.target.value)}catch{}}}><option value="tree">Phân tầng</option><option value="campaign">Chiến dịch</option><option value="sets">Nhóm</option><option value="ads">Bài quảng cáo</option></select>
 <select aria-label="Loại kết quả" value={objective} onChange={e=>{switches.clear();setObjective(e.target.value);go(0);select('');expand(new Set())}}>
 <option value="">Tất cả loại kết quả</option>
 {objective&&!options.includes(objective)&&<option value={objective}>{objective} (0)</option>}
 {options.map(name=><option key={name} value={name}>{name}</option>)}
 </select>
 <Popup title="Tùy chỉnh bảng">{view==='tree'&&<><button onClick={()=>expand(new Set([...roots.map(r=>r.id),...groupRows(rows,1).map(g=>g.id)]))}>Mở tất cả</button><button onClick={()=>expand(new Set())}>Thu gọn</button></>}
 <select value="" aria-label="Bộ cột" onChange={e=>set({...layout,cols:[...new Set<Col>([...({...presets,...sets})[e.target.value],...(advice?['grade','control','post'] as Col[]:[])])]})}><option disabled value="">Bộ cột</option>{Object.keys({...presets,...sets}).map(x=><option key={x}>{x}</option>)}</select>
 <b>Tùy chỉnh cột</b><div className="col-picker">
 <label><input type="checkbox" checked={pin} onChange={()=>set({...layout,pin:!pin})}/> Ghim tên</label>
 {(Object.keys(labels) as Col[]).slice(1).filter(c=>!['post','control','delivery'].includes(c)&&(advice||c!=='grade')).map(c=><label key={c}><input type="checkbox" checked={cols.includes(c)} onChange={()=>set({...layout,cols:cols.includes(c)?cols.filter(x=>x!==c):[...cols,c]})}/> {labels[c]}</label>)}
 <button onClick={()=>{const name=prompt('Tên bộ cột')?.trim();if(name&&!Object.hasOwn(presets,name))set({...layout,sets:{...sets,[name]:cols}})}}>Lưu bộ cột</button>
 <button onClick={()=>set({...initial,sets})}>Mặc định</button></div></Popup>
 <div className="pulse-tools bulk-actions">
  {switches.toolbar(roots.map(n=>n.target),roots.filter(n=>n.rec?.grade==='Kém hiệu quả').map(n=>n.target),view==='tree'?rows:[],accountNames)}
 </div>
 </div>
 {new Set(rows.map(r=>r.currency)).size>1&&<p className="px-3 pb-2">Nhiều đơn vị tiền · Lọc theo tài khoản để xem tổng chi phí.</p>}
 {!rows.length&&objective&&<p className="px-3 pb-2">Không có bài phù hợp. <button onClick={()=>{switches.clear();setObjective('');go(0)}}>Xóa lọc loại kết quả</button></p>}
 <div className="ad-scroll" ref={scroll} onScroll={e=>{try{sessionStorage.setItem(storage+':scroll',JSON.stringify([e.currentTarget.scrollLeft,e.currentTarget.scrollTop]))}catch{}}}><table className={pin?'pinned':''} style={{tableLayout:'fixed',width:cols.reduce((s,c)=>s+width(c),0)}} aria-label="Hiệu quả quảng cáo">
 <colgroup>{cols.map(c=><col key={c} style={{width:width(c)}}/>)}</colgroup>
 <thead><tr>{cols.map(c=><th key={c} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData('text/plain') as Col,c)}}>
 {c==='control'?<span>Bật/tắt</span>:<><button draggable={c!=='name'&&c!=='post'} onDragStart={e=>e.dataTransfer.setData('text/plain',c)} onClick={()=>{order({field:c,dir:c===sort.field?-sort.dir:-1});go(0)}}>{labels[c]}{sort.field===c?sort.dir===1?' ↑':' ↓':''}</button>
 <span className="resizer" title="Kéo để đổi độ rộng · Nhấn đúp để tự căn" onDoubleClick={()=>resize(c,Math.max(labels[c].length,...roots.map(r=>String(r.cells[c]??'').length))*9+62)}
 onPointerDown={e=>{const x=e.clientX,w=width(c),handle=e.currentTarget;handle.setPointerCapture(e.pointerId);drag(true);handle.onpointermove=ev=>resize(c,w+ev.clientX-x);handle.onlostpointercapture=()=>{drag(false);handle.onpointermove=null}}}/></>}</th>)}</tr></thead>
 <tbody>{roots.slice(index*25,index*25+25).map(n=>render(n,view==='ads'?2:view==='sets'?1:0))}</tbody>
 <tfoot><tr>{cols.map(c=><td key={c}>{multiple&&c===(cols.includes('results')?'results':cols.includes('objective')?'objective':'value')?
 <Popup title="Tổng theo loại kết quả" label={c==='objective'?'Nhiều loại ▾':'Xem tổng ▾'}>
 {totals.map(t=><section key={t.key}><strong>{t.objective||'Chưa xác định'} · {t.currency}</strong>
 <p>Chi tiêu {fmt(t.spend)} · Kết quả {fmt(t.results)}{t.partial?'*':''} · Giá/KQ {fmt(t.value)}{t.partial&&t.value!=null?'*':''}</p>
 {t.indicator&&<small>{t.indicator}</small>}</section>)}
 {totals.some(t=>t.partial)&&<small>* {partialHint}</small>}</Popup>:
 <span title={totals[0]?.partial?partialHint:undefined}>{fmt(total[c])}{totals[0]?.partial&&(c==='results'||c==='value')&&total[c]!=null?'*':''}</span>}</td>)}</tr></tfoot></table></div>
 <footer><span>{index*25+1}–{Math.min(roots.length,(index+1)*25)} / {roots.length} dòng · {rows.length} bài</span>
 <button aria-label="Trang trước" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={17}/></button>
 <button aria-label="Trang sau" disabled={index===last} onClick={()=>go(index+1)}><ChevronRight size={17}/></button></footer>
 {preview&&<Preview r={preview} close={()=>viewAd(null)}/>}
 {active&&<dialog ref={dialog} aria-label="Chi tiết quảng cáo" onClose={()=>select('')} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
 <article><header><h2>{active.name}</h2><button aria-label="Đóng" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
 <p>{active.campaign} / {active.set}</p><small>TK {names[active.account]||active.accountName} · {active.account} · ID {active.id} · {active.currency}</small>
 <PostLink r={active}/>
 {advice&&<p>{advice(active,2).grade} · {advice(active,2).tip} · {advice(active,2).why}</p>}
 {!advice&&(suggestion(active,previous)||decided(active))&&<aside>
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

function Mini({r,open}:{r:Row;open:()=>void}){
 const [broken,fail]=useState(false),url=mediaUrl(r.thumbnail);
 return <div className="media-cell" onClick={e=>e.stopPropagation()}>
 <button type="button" aria-label={'Xem trước '+r.name} title="Xem trước nội dung" onClick={open}>
 {url&&!broken?<img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>fail(true)}/>:<span>▧</span>}
 {formatOf(r)==='Video'&&<b>▶</b>}</button><PostLink r={r}/></div>
}
function Preview({r,close}:{r:Row;close:()=>void}){
 const [data,set]=useState<{image:string;thumbnail:string;source:string;text:string;postId:string;mediaType:string}|null>(null);
 const [error,note]=useState(''),[broken,fail]=useState(false);
 useEffect(()=>{
  const ctrl=new AbortController();
  fetch('/api/meta/ad-management',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'previewAd',adId:r.id,accountId:r.account})}).then(async res=>{
   const result=await res.json();if(!res.ok)throw Error();set(result)
  }).catch(()=>{if(!ctrl.signal.aborted)note('Chưa tải được nội dung từ Meta. Mở liên kết bên dưới để xem.')});
  return()=>ctrl.abort()
 },[r.account,r.id]);
 const src=mediaUrl(data?.source),image=mediaUrl(data?.image)||mediaUrl(data?.thumbnail)||mediaUrl(r.thumbnail);
 return <Panel title={r.name||'Xem trước quảng cáo'} close={close}>
 <small>{r.campaign} · {r.set}</small>
 {data?.text&&<p style={{whiteSpace:'pre-wrap'}}>{data.text}</p>}
 {src&&!broken?<video className="preview-art" controls playsInline preload="metadata" poster={image||undefined} src={src} onError={()=>fail(true)}/>:image?<img className="preview-art" src={image} alt="Ảnh quảng cáo" referrerPolicy="no-referrer" onError={()=>note('Ảnh đã hết hạn hoặc không khả dụng.')}/>:null}
 <small role="status">{error||(!data?'Đang tải nội dung…':(!src||broken)&&(data.mediaType==='Video'||formatOf(r)==='Video')?'Không phát được video tại đây. Mở liên kết để xem.':!image&&!src?'Meta chưa trả tệp xem trước.':data.mediaType==='Hỗn hợp'?'Bản xem trước chỉ hiển thị một nội dung.':'')}</small>
 <PostLink r={data?.postId?{...r,postId:data.postId}:r}/>
 </Panel>
}

import {preference} from "@/lib/report-device";
