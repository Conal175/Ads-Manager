'use client';
import {RefreshCw,SlidersHorizontal,ArrowUpRight,ChevronRight,CalendarDays,Download,Search} from 'lucide-react';
import {OverviewCharts} from './OverviewCharts';
import {useEffect,useState} from 'react';
import {advice,sum,videoAdvice,type Line} from '@/lib/ops-analysis';
import {labels as goalLabels} from '@/lib/report-identity';
import {DailyTrend} from './DailyTrend';
import {Metrics} from './Metrics';
import {reportCsv} from '@/lib/report-export';
type RecordRow={scope:string;ref:string;kind:string;data:{market:string;product:string;source?:string;orders:number;revenue:number;cost:number;decision:string;active:boolean;notify:boolean;last?:string;error?:boolean}};
type Snapshot={lines:Line[];loaded:{time:string;account:string}[]};
type Data=Snapshot&{records:RecordRow[];accounts:string[];products:string[];previous:Snapshot;previousRef:string};
const fmt=(n:number|null)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const pct=(a:number|null,b:number|null)=>a!=null&&b?fmt(a*100/b)+'%':'—';
const date=(n=0)=>new Date(Date.now()-86400000*n).toISOString().slice(0,10);
const unique=(xs:string[])=>[...new Set(xs.filter(Boolean))];
async function send(body:object){
 const res=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await res.json();if(!res.ok)throw Error(d.error);return d;
}
const labels:Record<string,string>=goalLabels;
const key=(r:Line)=>r.account+':'+r.id;
export function Operations({mode}:{mode:'home'|'actions'|'report'}){
 const [hidden,setHidden]=useState<number[]>([]),[tip,setTip]=useState('');
 useEffect(()=>{try{const v=JSON.parse(localStorage.getItem('ops-cols-'+mode)||'[]');if(Array.isArray(v))setHidden(v)}catch{}},[mode]);
 const [salesReady,setSalesReady]=useState(false);
 const [market,setMarket]=useState('');
 const [names,setNames]=useState<Record<string,string>>({});
 const [periods,setPeriods]=useState<{scope:string;ref:string}[]>([]),[admin,setAdmin]=useState(false),[ready,setReady]=useState(false);
 const [account,setAccount]=useState(''),[since,setSince]=useState(date(6)),[until,setUntil]=useState(date()),[version,refresh]=useState(0);
 const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [tab,setTab]=useState(mode==='actions'?'Chờ xử lý':'Quảng cáo'),[product,setProduct]=useState(''),[goal,setGoal]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('');
 const [dim,setDim]=useState('age'),[segments,setSegments]=useState<Record<string,string>[]>([]);
 const [selected,setSelected]=useState<string[]>([]);
 function change(ref:string){const [s,u]=ref.split('_');setSince(s);setUntil(u)}
 useEffect(()=>{let ok=true;send({action:'list'}).then(d=>{if(ok){setPeriods(d.periods);setAdmin(d.admin);setSalesReady(d.salesReady);const q=new URLSearchParams(window.location.search);
 const period=q.get('period')||'';
 if(/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(period))change(period);
 else if(d.periods[0]?.ref)change(d.periods[0].ref);
 const id=q.get('account')||'';
 if(d.periods.some((p:{scope:string})=>p.scope===id))setAccount(id);
 setProduct(q.get('product')||'');setGoal(q.get('goal')||'');setMarket(q.get('market')||'');
 setStatus(q.get('status')||'');setSearch(q.get('search')||'');setTip(q.get('tip')||'');
 setReady(true)}}).catch(()=>setNotice('Không tải được danh sách kỳ.'));return()=>{ok=false}},[]);
 useEffect(()=>{if(!ready)return;let ok=true;setData(undefined);setSegments([]);setSelected([]);
 send({action:'read',account,since,until}).then(d=>{if(ok)setData(d)}).catch(e=>{if(ok)setNotice(e.message)});
 return()=>{ok=false}},[ready,account,since,until,version]);
 async function run(fn:()=>Promise<void>,msg='Đã cập nhật.'){
  setBusy(true);setNotice('');
  try{await fn();setNotice(msg);refresh(v=>v+1)}catch(e){setNotice(e instanceof Error?e.message:'Không thể cập nhật.')}finally{setBusy(false)}
 }
 function mutate(action:string,extra:object){return send({action,since,until,account,...extra})}
 async function sync(previous=false){
  const ids=account?[account]:unique(periods.map(p=>p.scope));if(!ids.length)throw Error('Nhập ID tài khoản quảng cáo.');
  const refs=[since+'_'+until];if(previous&&data)refs.push(data.previousRef);
  const failed:string[]=[];
  for(const id of ids)for(const ref of refs){
   const [s,u]=ref.split('_');
   try{await mutate('sync',{account:id,since:s,until:u});setPeriods(old=>[{scope:id,ref},...old.filter(p=>p.scope!==id||p.ref!==ref)])}catch{failed.push(id+' '+ref)}
  }
  if(failed.length){refresh(v=>v+1);throw Error('Chưa tải đủ hoặc thiếu quyền Meta. Giữ dữ liệu cũ cho '+failed.join(', '))}
 }
 const lines=data?.lines??[];
 const markets=new Map(data?.records.filter(x=>x.kind==='market').map(x=>[x.scope,x.data.market]));
 const filter=(r:Line)=>(!market||markets.get(r.account)===market)&&(!product||r.product===product)&&(!goal||r.objective===goal)&&(!status||r.status===status||r.grade===status)&&[r.name,r.id,r.campaignId,r.campaign,r.set,r.code].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 const rows=lines.filter(filter).sort((a,b)=>(b.spend??0)-(a.spend??0));
 const prev=data?.previous.lines.filter(filter)??[];
 const old=new Map(prev.map(r=>[key(r),r]));
 const currencies=unique(rows.map(r=>r.currency));
 const unit=currencies.length===1&&rows.every(r=>r.currency)?currencies[0]:'';
 const spend=unit?sum(rows,'spend'):null;
 const comparison=unit&&prev.every(r=>r.currency===unit)&&data?.loaded.length===data?.previous.loaded.length&&data?.loaded.every(a=>data.previous.loaded.some(b=>a.account===b.account))?sum(prev,'spend'):null;
 const counts=unique(rows.map(r=>r.objective));
 const single=counts.length===1&&rows.every(r=>r.objective)&&counts[0]!=='TRAFFIC';
 const result=single?sum(rows,'results'):null;
 const prevResult=single&&prev.every(r=>r.objective===counts[0])?sum(prev,'results'):null;
 const decisions=data?.records.filter(r=>r.kind==='decision')??[];
 const decided=(r:Line)=>decisions.find(d=>d.scope===r.account&&d.ref.endsWith(':'+r.id))?.data.decision;
 const queue=rows.filter(r=>!tip||advice(r,old.get(key(r)))===tip).filter(r=>Boolean(decided(r)&&decided(r)!=='Mở lại')===(tab==='Lịch sử'));
 const [filters,setFilters]=useState(false),[sort,setSort]=useState('spend');
 const [group,setGroup]=useState('');
 const urgent=(r:Line)=>r.status==='chưa đạt'||advice(r,old.get(key(r)))==='Kiểm tra chi tiêu';
 const category=(r:Line)=>urgent(r)?'Ưu tiên':advice(r,old.get(key(r)))==='Thử tăng ngân sách'?'Tăng ngân sách':r.status==='đạt'?'Đạt KPI':!r.target||r.status==='cần kiểm tra'?'Thiếu KPI':'Theo dõi';
 const rank=(r:Line)=>['Ưu tiên','Tăng ngân sách','Theo dõi','Thiếu KPI','Đạt KPI'].indexOf(category(r));
 function link(path:string,extra:Record<string,string>={}){
  const q=new URLSearchParams({period:since+'_'+until,account,product,goal,market,...extra});
  return path+'?'+q.toString();
 }
 const picked=[product,goal,market].filter(Boolean).length;
 const active=queue.filter(r=>!group||category(r)===group).sort((a,b)=>rank(a)-rank(b));
 const displayed=mode==='actions'?active:[...rows];
 if(mode==='report'&&sort!=='spend')displayed.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='result'?(b.results??-1)-(a.results??-1):rank(a)-rank(b));
 const [limit,setLimit]=useState(100);
 const schedule=data?.records.find(r=>r.kind==='schedule'&&r.scope===account)?.data;
 function decide(list:Line[],decision:string){
  if(!list.length||!confirm(decision+' '+list.length+' dòng trong sổ nội bộ? Không thay đổi Meta.'))return;
  void run(async()=>{for(const r of list)await mutate('decision',{id:r.id,account:r.account,decision})})
 }
 async function download(excel=false){
  const cells=[['Từ','Đến','TKQC','Chiến dịch','Nhóm','Quảng cáo','ID','Sản phẩm','Mục tiêu','Chi tiêu','Tiền','Kết quả','KPI','Thực tế','Đánh giá','Nguồn mục tiêu','Lý do','Mua hàng','Đăng ký','Hội thoại','Xem trang đích','Video ID','Creative ID','Post ID','Gợi ý'],...displayed.map(r=>[since,until,r.account,r.campaign,r.set,r.name,r.id,r.product,r.objective,r.spend,r.currency,r.results,r.target,r.value,r.grade,r.source,r.reason,r.purchases,r.registrations,r.messages,r.landing,r.videoId,r.creativeId,r.postId,advice(r,old.get(key(r)))])];
  const blob=excel?new Blob([new Uint8Array((await import('@/lib/ops-excel')).makeExcel(cells))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}):new Blob([reportCsv(cells)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ads-'+since+'-'+until+(excel?'.xlsx':'.csv');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const sales=data?.records.filter(r=>r.kind==='sale'&&(!market||markets.get(r.scope)===market)&&(!product||r.data.product===product))??[];
 const actual=(k:'revenue'|'orders'|'cost')=>sales.length?sales.reduce((n,r)=>n+r.data[k],0):null;
 const rev=actual('revenue'),cost=actual('cost');
 const comparable=!lines.some(r=>!r.product&&r.spend!==0)&&account&&product&&!search&&!goal&&!status&&unit==='VND'&&sales.length===(Date.parse(until)-Date.parse(since))/86400000+1;
 const tabs=mode==='report'?['Quảng cáo','Video','Đối tượng','Doanh thu','Lịch sử kỳ']:mode==='actions'?['Chờ xử lý','Lịch sử']:[];
 return <div className={'space-y-4 ops monitor '+mode}>
 <header className="monitor-head"><div><span className="eyebrow">THEO DÕI</span><h1>{mode==='home'?'Tổng quan':mode==='actions'?'Đề xuất':'Báo cáo'}</h1>
 <p>{mode==='home'?'Theo dõi chi tiêu và mức độ đạt mục tiêu.':mode==='actions'?'Xử lý quảng cáo vượt ngưỡng trước. Đánh dấu xử lý chỉ lưu trong web.':'So sánh hiệu quả và tìm nguyên nhân chênh lệch KPI.'}</p></div>
 <button className="pulse-primary" disabled={busy||!ready} onClick={()=>run(()=>sync())}><RefreshCw size={16} className={busy?'animate-spin':''}/> Đồng bộ Meta</button></header>
 <fieldset disabled={busy} className="pulse-panel timebox">
 <div className="pulse-tools"><CalendarDays size={18}/>
 <select aria-label="Tài khoản" value={account} onChange={e=>setAccount(e.target.value)}><option value="">Tất cả tài khoản</option>{unique([...periods.map(p=>p.scope),account]).map(x=><option key={x}>{names[x]?names[x]+' · '+x:x}</option>)}</select> <select aria-label="Chọn kỳ" value="" onChange={e=>e.target.value&&change(e.target.value)}><option value="">Kỳ đã lưu</option>{unique(periods.map(p=>p.ref)).sort().reverse().map(x=><option key={x} value={x}>{x.replace('_',' → ')}</option>)}</select> {[0,1,3,7,14,30].map(n=><button aria-pressed={since===date(n<=1?n:n-1)&&until===date(n===1?1:0)} key={n} onClick={()=>{setSince(date(n<=1?n:n-1));setUntil(date(n===1?1:0))}}>{n===0?'Hôm nay':n===1?'Hôm qua':n+' ngày'}</button>)}
 <button aria-expanded={filters} onClick={()=>setFilters(!filters)}><SlidersHorizontal size={15}/> Bộ lọc {picked||''}</button></div>
 <div className="period-line"><button onClick={()=>setFilters(!filters)}>{since.split('-').reverse().join('/')} – {until.split('-').reverse().join('/')}</button> {data&&<p>{data.loaded.length}/{data.accounts.length} TKQC có dữ liệu đúng kỳ · {data.loaded.length?'Cập nhật từ '+new Date(Math.min(...data.loaded.map(x=>Date.parse(x.time)))).toLocaleString('vi-VN'):'Chọn kỳ đã lưu hoặc đồng bộ.'}</p>}</div>
 {(picked>0||status||search||tip||group)&&<div className="applied-filters">{[market,product,labels[goal],status,search,tip,group].filter(Boolean).map((x,i)=><span key={i}>{x}</span>)}<button onClick={()=>{setProduct('');setGoal('');setStatus('');setSearch('');setGroup('');setTip('');setMarket('');setSelected([])}}>Xóa tất cả ×</button></div>}
 {filters&&<div className="filter-panel space-y-3"><div className="pulse-tools"> <input aria-label="Từ ngày" type="date" value={since} onChange={e=>setSince(e.target.value)}/><input aria-label="Đến ngày" type="date" value={until} onChange={e=>setUntil(e.target.value)}/> <select aria-label="Sản phẩm"  value={product} onChange={e=>setProduct(e.target.value)}><option value="">Mọi sản phẩm</option>{unique([...lines.map(r=>r.product),...(data?.products||[]),product]).map(p=><option key={p}>{p}</option>)}</select> <select aria-label="Mục tiêu" value={goal} onChange={e=>setGoal(e.target.value)}><option value="">Mọi mục tiêu</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select> <select aria-label="Thị trường tài khoản" value={market} onChange={e=>setMarket(e.target.value)}><option value="">Mọi thị trường</option>{unique([...markets.values(),market]).map(x=><option key={x}>{x}</option>)}</select> </div>
 <div className="pulse-tools">  {admin&&<button onClick={()=>run(async()=>{  const response=await fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'accounts'})});  const d=await response.json();if(!response.ok)throw Error(d.error);  setNames(Object.fromEntries(d.accounts.map((a:{id:string;name:string})=>[a.id,a.name])));  setPeriods(old=>[...old,...d.accounts.map((a:{id:string})=>({scope:a.id,ref:''}))]); },'Đã tải danh sách TKQC (tối đa 100).')}>Tìm TKQC Meta</button>} {admin&&<button onClick={()=>{const v=prompt('ID tài khoản quảng cáo')?.trim().replace(/^act_/,'');if(v&&/^\d+$/.test(v))setAccount(v)}}>+ TKQC</button>} {account&&admin&&<button onClick={()=>{const market=prompt('Gắn nhãn thị trường cho toàn TKQC '+account,markets.get(account)||'')?.trim();if(market)void run(async()=>{await mutate('market',{market})})}}>Gán thị trường</button>} {data&&<button onClick={()=>run(()=>sync(true))}>Lấy cả kỳ trước</button>}</div> {admin&&account&&<details><summary>Tự động đồng bộ hôm qua {schedule?.active?'· Đang bật':'· Tắt'}</summary> <div className="pulse-tools mt-2"><button onClick={()=>run(async()=>{await mutate('schedule',{schedule:{active:!schedule?.active,notify:false}})})}>{schedule?.active?'Tắt lịch':'Bật lịch hàng ngày'}</button> {schedule?.active&&<button onClick={()=>{if(confirm('Thay đổi gửi báo cáo hàng ngày cho TKQC này tới Telegram đã cấu hình?'))void run(async()=>{await mutate('schedule',{schedule:{active:true,notify:!schedule.notify}})})}}>{schedule.notify?'Tắt':'Bật'} báo cáo Telegram</button>}</div><p>{schedule?.error?'Lần đồng bộ gần nhất lỗi. ':schedule?.last?'Kỳ gần nhất '+schedule.last+' · ':''}Cần CRON_SECRET trên Vercel. Chỉ gửi tới kênh đã cấu hình.</p></details>}
 <p>Ngày nhanh tính theo UTC. Kỳ chưa lưu cần đồng bộ để lấy số liệu.</p></div>}
 </fieldset>
 {(notice||busy)&&<p role="status" className="rounded-lg bg-amber-50 p-3">{busy?'Đang xử lý…':notice}</p>}
 {!data&&!notice&&<p role="status" className="pulse-panel">Đang đọc báo cáo…</p>} {data&&<fieldset disabled={busy} className="min-w-0 space-y-4">
 {tabs.length>0&&<div className="pulse-tools monitor-tabs">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setGroup('');setSearch('');setStatus('');setTip('');setSelected([])}}>{t}</button>)}</div>}
 {tab==='Lịch sử kỳ'?<div className="pulse-panel">{periods.filter(p=>p.ref).map(p=><button className="block py-2" key={p.scope+p.ref} onClick={()=>{change(p.ref);setAccount(p.scope);setTab('Quảng cáo')}}>{p.scope} · {p.ref.replace('_',' → ')} →</button>)}</div>:
 tab==='Doanh thu'?<section className="pulse-panel space-y-4">
 <h2>Đối soát theo sản phẩm và tài khoản · VND</h2>
 {admin&&<details><summary>Kết nối CRM · {salesReady?'Đã cấu hình khóa':'Chưa cấu hình khóa'}</summary><p>Gửi tổng từng ngày đến POST /api/operations/sales bằng Authorization Bearer với ADS_SALES_SECRET từ máy chủ (ít nhất 32 ký tự). Không gửi thông tin cá nhân. Bản nhập tay được ưu tiên.</p><code className="break-all">{JSON.stringify({account:account||'123',date:until,product:product||'GI',orders:2,revenue:800000,cost:300000})}</code></details>}
 <Metrics items={[[ 'Đơn chốt',fmt(actual('orders'))],['Doanh thu',fmt(rev)],['ROAS',comparable&&spend&&rev!==null?fmt(rev/spend):'—'],['Lãi sau quảng cáo',comparable&&rev!==null&&cost!==null&&spend!==null?fmt(rev-cost-spend):'—']]}/>
 <p>Chi phí / đơn chốt {fmt(comparable&&spend!==null&&actual('orders')?spend/actual('orders')!:null)} ₫ · Lợi nhuận = doanh thu thuần − chi phí ngoài quảng cáo − chi tiêu.</p>
 <p>{sales.length} bản ngày. Chọn 1 TKQC, 1 sản phẩm, gán đủ chiến dịch có chi tiêu, bỏ các bộ lọc khác và nhập đủ ngày để đối soát. Doanh thu chỉ tính số đã nhập.</p>
 {admin&&account&&<form className="pulse-tools" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const sale={date:f.get('date'),product:String(f.get('sku')).toUpperCase(),orders:Number(f.get('orders')),revenue:Number(f.get('revenue')),cost:Number(f.get('cost'))};if(confirm('Lưu hoặc thay số liệu ngày '+sale.date+' cho '+sale.product+'?'))void run(async()=>{await mutate('sale',{sale})})}}>
 <input required type="date" name="date" min={since} max={until} defaultValue={until}/><input name="sku" required defaultValue={product} placeholder="Mã sản phẩm"/>
 {['Đơn chốt','Doanh thu thuần','Chi phí ngoài ads'].map((l,i)=><input key={l} required min="0" type="number" name={['orders','revenue','cost'][i]} placeholder={l}/>)}<button>Lưu ngày</button></form>}
 {sales.map(s=><p key={s.ref+s.scope}>{s.data.source==='crm'?'CRM':'Nhập tay'} · {s.scope} · {s.ref} · {s.data.orders} đơn · {fmt(s.data.revenue)} ₫</p>)}</section>:
 tab==='Đối tượng'?<section className="pulse-panel space-y-3"><div className="pulse-tools"><select value={dim} onChange={e=>{setDim(e.target.value);setSegments([])}}>{Object.entries({country:'Thị trường',age:'Tuổi',gender:'Giới tính',region:'Khu vực',publisher_platform:'Nền tảng',platform_position:'Vị trí'}).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
 <button disabled={!account} onClick={async()=>{setBusy(true);setNotice('');try{setSegments((await mutate('dimension',{dimension:dim})).rows)}catch{setNotice('Meta không trả phân tích này.')}finally{setBusy(false)}}}>Tải phân tích toàn TKQC</button></div><p>Chọn một tài khoản. Phân tích này không lọc theo sản phẩm.</p>
 {segments.map((s,i)=><div key={i}>{s[dim]} · {s.spend} {s.account_currency} · CTR {pct(Number(s.inline_link_clicks),Number(s.impressions))}</div>)}</section>:
 <>
 {mode!=='actions'&&<Metrics items={[[ 'Chi tiêu',fmt(spend)+' '+unit],['Quảng cáo có dữ liệu',rows.length],[single?labels[counts[0]]:'Đạt KPI',single?fmt(result):rows.filter(r=>r.status==='đạt').length],[single?'Chi phí / kết quả':'Chưa đạt',single?fmt(result&&spend!=null?spend/result:null):rows.filter(r=>r.status==='chưa đạt').length]]}/>}
 {mode!=='actions'&&<p>So với {data.previousRef.replace('_',' → ')} · {comparison&&spend!==null?fmt(100*(spend-comparison)/comparison)+'% chi tiêu':'Chưa đủ dữ liệu so sánh'} {prevResult&&result!==null&&comparison&&spend!==null&&result>0?' · KQ '+fmt(100*(result/prevResult-1))+'% · Giá/KQ '+fmt(100*(spend/result/(comparison/prevResult)-1))+'%':''} · {rows.filter(r=>!r.objective||!r.product).length} quảng cáo cần gán KPI.</p>}
 {mode!=='actions'&&<details className="pulse-panel space-y-3" open={mode==='report'&&tab==='Quảng cáo'}>
 <summary>Sự kiện Meta · kể cả quảng cáo chưa gán mục tiêu</summary>
 <Metrics items={([['Hội thoại','messages'],['Lượt mua','purchases'],['Đăng ký','registrations'],['Xem trang đích','landing']] as const).map(([label,k])=>{const found=rows.filter(r=>r[k]!==null);return [label+' · '+found.length+'/'+rows.length+' dòng',fmt(sum(found,k))]})}/>
 <p>Chỉ cộng dòng có sự kiện. Lượt mua ưu tiên omni_purchase, sau đó purchase hoặc sự kiện Pixel. Không cộng các loại mua trên cùng một dòng. Doanh thu thực xem tại Đối soát.</p></details>}
 {mode==='home'&&!!rows.length&&<OverviewCharts rows={rows} unit={unit} link={link}/>}
 {mode==='home'&&!rows.length&&<section className="pulse-panel empty-view">Chưa có quảng cáo phù hợp. Chọn kỳ đã lưu, xóa bộ lọc hoặc đồng bộ Meta.</section>}
 {mode==='home'?<div className="grid gap-4 lg:grid-cols-2">
 <section className="pulse-panel space-y-3"><h2>Chi tiêu theo sản phẩm</h2>
 {unique(rows.map(r=>r.product||'Chưa gán')).map(p=>{const group=rows.filter(r=>(r.product||'Chưa gán')===p),v=unit?sum(group,'spend'):null;return <div key={p}><b>{p}</b> · {fmt(v)} {unit} · {group.length} quảng cáo<progress className="block w-full accent-teal-700" max={spend||1} value={v||0}/></div>})}
 <p>{new Set(rows.map(r=>r.account+':'+r.campaignId)).size} chiến dịch · {rows.filter(r=>r.status==='đạt').length} quảng cáo đạt KPI</p>
 <a href={link('/ad-accounts/evaluation')}>Xem báo cáo và gán KPI →</a></section>
 <section className="pulse-panel space-y-3"><h2>Việc cần xử lý</h2>{unique(queue.map(r=>advice(r,old.get(key(r))))).map(x=><a href={link('/actions',{tip:x})} key={x} className="queue-link"><span>{x}</span><b>{queue.filter(r=>advice(r,old.get(key(r)))===x).length}</b><ChevronRight size={16}/></a>)}
 <a href={link('/actions')}>Mở đề xuất →</a> {admin&&<>· <a href="/comments">Bình luận →</a></>}</section>
 <section className="pulse-panel space-y-3"><h2>Đơn hàng đã đối soát</h2><p>{sales.length?fmt(actual('orders'))+' đơn · '+fmt(rev)+' ₫ · '+sales.length+' bản theo ngày':'Chưa có đối soát. Nhập tại Báo cáo → Doanh thu.'}</p><p>Theo tài khoản và sản phẩm, không chia theo mục tiêu. ROAS {comparable&&spend&&rev!==null?fmt(rev/spend):'—'}</p></section>
 <section className="pulse-panel space-y-2"><h2>Chi phí theo mục tiêu</h2>{!counts.length&&<p>Gán mục tiêu trong Báo cáo để xem chi phí trên mỗi kết quả.</p>}{counts.map(c=>{const group=rows.filter(r=>r.objective===c),v=sum(group,'spend'),n=sum(group,'results');return <p key={c}>{labels[c]} · {fmt(n)} kết quả · Giá/KQ {fmt(n&&v!==null&&unit?v/n:null)} {unit}</p>})}</section>
 {account&&<div className="lg:col-span-2"><DailyTrend key={account+since+until} account={account} since={since} until={until}/></div>}
 </div>:<>
 {admin&&rows.some(r=>!r.objective||!r.product)&&<details className="pulse-panel"><summary>Gán KPI cho chiến dịch chưa phân loại · {new Set(rows.filter(r=>!r.objective||!r.product).map(r=>r.account+r.campaignId)).size} chiến dịch</summary>
 <p>Chọn đúng mục tiêu trước khi đánh giá. Mỗi lần gán áp dụng cho tất cả quảng cáo của chiến dịch này, không sửa Meta.</p>
 {[...new Map(rows.filter(r=>!r.objective||!r.product).map(r=>[r.account+':'+r.campaignId,r])).values()].map(r=><form className="pulse-tools border-b py-2" key={r.account+r.campaignId} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(async()=>{await mutate('map',{account:r.account,id:r.campaignId,mapping:{product:f.get('p'),objective:f.get('o')}})})}}>
 <span className="grow">{r.campaign} · {r.campaignId}</span><select name="p" required><option value="">Sản phẩm</option>{data.products.map(p=><option key={p}>{p}</option>)}</select><select name="o" required><option value="">Chọn mục tiêu</option>{Object.entries(labels).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select><button>Gán KPI</button></form>)}</details>}
 {tab!=='Video'&&<details className="pulse-panel"><summary>Cách đọc 7 mức đánh giá</summary>
 <p>Chi phí/KPI · Rất tốt ≤80% · Tốt ≤100% · Theo dõi ≤120% · Kém ≤150% · Rất kém trên 150%. Biên cảnh báo riêng nếu đã đặt sẽ thay mốc 120%. Chưa đủ ngưỡng là Đang thử nghiệm. Không có số liệu là Thiếu dữ liệu.</p>
 <p>Với 0 kết quả được ghi rõ, so sánh chi tiêu theo 1, 2, 3 lần KPI. Kiểm tra sự kiện trước khi dừng. Tiếp cận cũ vẫn đánh giá theo ngưỡng tối thiểu.</p></details>}
 {mode==='actions'&&<div className="triage">{['','Ưu tiên','Tăng ngân sách','Theo dõi','Thiếu KPI','Đạt KPI'].map(x=><button key={x} aria-pressed={group===x} onClick={()=>{setGroup(x);setSelected([])}}><span>{x||'Tất cả'}</span><strong>{x?queue.filter(r=>category(r)===x).length:queue.length}</strong></button>)}</div>}
 <div className="pulse-panel pulse-tools list-tools"><Search size={16}/><input aria-label="Tìm quảng cáo" placeholder="Tên, ID, mã media" value={search} onChange={e=>setSearch(e.target.value)}/>
 {mode==='report'&&tab==='Quảng cáo'&&<select aria-label="Sắp xếp" value={sort} onChange={e=>setSort(e.target.value)}><option value="spend">Chi tiêu cao</option><option value="result">Nhiều kết quả</option><option value="priority">Cần xử lý trước</option><option value="name">Tên A–Z</option></select>}
 <select aria-label="Kết luận" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Mọi kết luận</option>{unique(lines.flatMap(r=>[r.grade,r.status])).map(x=><option key={x}>{x}</option>)}</select>
 {mode==='actions'&&<select aria-label="Nhóm đề xuất" value={tip} onChange={e=>setTip(e.target.value)}><option value="">Mọi đề xuất</option>{unique(rows.map(r=>advice(r,old.get(key(r))))).map(t=><option key={t}>{t}</option>)}</select>}
 {mode==='report'&&tab!=='Video'&&<details><summary>Cột hiển thị</summary>{['Chi tiêu','Kết quả','Thực tế / KPI','Đánh giá'].map((l,i)=><label key={l} className="mr-2"><input type="checkbox" checked={!hidden.includes(i+2)} onChange={e=>{const next=e.target.checked?hidden.filter(n=>n!==i+2):[...hidden,i+2];setHidden(next);try{localStorage.setItem('ops-cols-'+mode,JSON.stringify(next))}catch{}}}/>{l}</label>)}</details>}
 <button disabled={!displayed.length} onClick={()=>download(true)}><Download size={15}/> Excel</button><button disabled={!displayed.length} onClick={()=>download()}>CSV · {displayed.length}</button></div>
 {mode==='actions'&&<div className="pulse-tools bulk"><button onClick={()=>setSelected(active.map(key))}>Chọn {active.length} dòng</button><button onClick={()=>setSelected([])}>Bỏ chọn</button>{(tab==='Lịch sử'?['Mở lại']:['Đã xử lý','Bỏ qua']).map(x=><button disabled={!active.some(r=>selected.includes(key(r)))} key={x} onClick={()=>decide(active.filter(r=>selected.includes(key(r))),x)}>{x}</button>)}</div>}
 {mode==='actions'?<section className="action-deck">
 {displayed.slice(0,limit).map(r=><article className="pulse-panel" key={key(r)}>
 <div className="case-line"><input type="checkbox" aria-label={'Chọn '+r.name} checked={selected.includes(key(r))} onChange={e=>setSelected(e.target.checked?[...selected,key(r)]:selected.filter(x=>x!==key(r)))}/>
 <div><b>{advice(r,old.get(key(r)))}</b><p>{r.campaign} · {r.name}</p></div>
 <div><small>Chi tiêu</small><strong>{fmt(r.spend)} {r.currency}</strong></div>
 <div><small>{r.objective==='TRAFFIC'?'Tiếp cận':'Giá/KQ'} / KPI</small><strong>{fmt(r.value)} / {fmt(r.target)}</strong></div>
 <span className="pulse-badge" data-status={r.status}>{r.grade}</span>
 <button onClick={()=>decide([r],tab==='Lịch sử'?'Mở lại':'Đã xử lý')}>{tab==='Lịch sử'?'Mở lại':'Đã xử lý'}</button></div>
 <details><summary>{r.reason} · Xem chi tiết</summary>
 <p>Nguồn mục tiêu · {r.source}</p><p>TKQC {r.account} · ID {r.id} · {r.product} {labels[r.objective]} · {decided(r)}</p>
 <div className="pulse-tools mt-2"><a href={link('/ad-accounts/evaluation',{account:r.account,search:r.id})}>Xem báo cáo <ArrowUpRight size={14}/></a>
  {admin&&tab!=='Lịch sử'&&<button className="block text-rose-800 mt-2" onClick={()=>{if(confirm('Tạm dừng quảng cáo thật trên Meta? '+r.name+' · ID '+r.id+' · TKQC '+r.account+' · Dữ liệu báo cáo kỳ '+since+' đến '+until))void run(async()=>{await mutate('pause',{id:r.id,account:r.account,confirmation:'PAUSED'})},'Meta đã xác nhận tạm dừng.')}}>Tạm dừng trên Meta</button>}</div></details></article>)}
 {!active.length&&<p className="pulse-panel empty-view">Không có đề xuất trong nhóm này.</p>}
 {active.length>limit&&<button onClick={()=>setLimit(limit+100)}>Xem thêm</button>}</section>:
 tab==='Video'?<Videos rows={rows} old={old}/>:<div className="pulse-panel report-grid overflow-auto"><table className={hidden.map(n=>'ops-hide-'+n).join(' ')}><thead><tr>{['Quảng cáo','Chi tiêu','Kết quả','Thực tế / KPI','Đánh giá','Hành động'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {displayed.slice(0,limit).map(r=><tr key={key(r)}><td>
 <details><summary>{r.name} · {r.campaign}</summary><p>{r.account} / {r.set} / {r.id}</p><p>{r.source} · Video {r.videoId||"—"} · Creative {r.creativeId||"—"} · Post {r.postId||"—"}</p><p>CTR liên kết {fmt(r.linkCtr)}% · CPC {fmt(r.linkCpc)} · Tần suất {fmt(r.frequency)}</p>
 {admin&&<form className="pulse-tools" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(confirm('Áp dụng cho toàn chiến dịch '+r.campaign+' trong mọi kỳ?'))void run(async()=>{await mutate('map',{account:r.account,id:r.campaignId,mapping:{product:f.get('product'),objective:f.get('objective')}})})}}>
 <select name="product" required defaultValue={r.product}><option value="">Sản phẩm</option>{data.products.map(p=><option key={p}>{p}</option>)}</select>
 <select name="objective" required defaultValue={r.objective}><option value="">Mục tiêu</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><button>Gán KPI chiến dịch</button></form>}
 {admin&&<button className="text-teal-800" onClick={()=>{const code=prompt('Mã media cho quảng cáo '+r.name,r.code||'')?.toUpperCase();if(code)void run(async()=>{await mutate('code',{id:r.id,account:r.account,code})})}}>Gán mã media {r.code}</button>}</details>
 <p>{r.product} {labels[r.objective]}</p></td><td>{fmt(r.spend)} {r.currency}</td><td>{fmt(r.objective==='TRAFFIC'?r.reach:r.results)}</td>
 <td>{fmt(r.value)} / {fmt(r.target)}<p>{r.objective==='TRAFFIC'?'Người tiếp cận':r.objective==='CPM'?'Giá / 1.000 hiển thị':'Chi phí / KQ'}</p></td><td><span className="pulse-badge" data-status={r.status}>{r.grade}</span><p>{r.reason}</p></td>
 <td>{advice(r,old.get(key(r)))}<p>{decided(r)}</p><a href="/ad-accounts" onClick={()=>localStorage.setItem('ads-manager-last-account',r.account)}>Mở quản lý ↗</a>
</td></tr>)}</tbody></table>
 {!displayed.length&&<p>Không có dòng phù hợp. Kiểm tra kỳ, bộ lọc hoặc đồng bộ Meta.</p>}{displayed.length>limit&&<button className="pulse-primary" onClick={()=>setLimit(limit+100)}>Xem thêm · {limit}/{displayed.length}</button>}</div>}
 </>}</>}
 </fieldset>}
 </div>
}
function Videos({rows,old}:{rows:Line[];old:Map<string,Line>}){
 const groups=new Map<string,Line[]>();
 for(const r of rows){const media=r.code||(r.videoId?'Video '+r.videoId:r.creativeId?'Creative '+r.creativeId:r.postId?'Post '+r.postId:'');if(!media)continue;const id=[r.product||'Chưa gán',media,r.objective||'Chưa rõ mục tiêu',r.currency].join(' · ');groups.set(id,[...(groups.get(id)||[]),r])}
 return <section className="pulse-panel space-y-4"><h2>Hiệu quả theo mã media</h2>
 <p>Ghép theo mã thư viện hoặc ID Meta, cùng sản phẩm, mục tiêu và đơn vị tiền. Hook = lượt xem 3 giây / lượt hiển thị. Tỷ lệ xem sâu tính trên lượt xem 3 giây. Dấu — nghĩa là thiếu dữ liệu.</p>
 {!groups.size&&<p>Chưa có mã media và mục tiêu xác định. Hãy gán KPI trước.</p>}
 {[...groups].map(([id,list])=>{const views=sum(list,'views'),spend=sum(list,'spend'),results=sum(list,'results'),clicks=sum(list,'linkClicks'),impressions=sum(list,'impressions');
 return <div key={id} className="border-t pt-3"><b>{id}</b> · {list.length} quảng cáo · Chi tiêu {fmt(spend)} · Giá/KQ {fmt(spend!==null&&results?spend/results:null)}
 <p>Hook {pct(views,impressions)} · CTR {pct(clicks,impressions)} · Giá xem trang đích {fmt(spend!==null&&sum(list,'landing')?spend/sum(list,'landing')!:null)}</p>
 <div className="grid grid-cols-4 gap-3">{[25,50,75,95].map((n,i)=><span key={n}>Xem {n}% · {pct(list.every(r=>r.watched[i]!=null)?list.reduce((a,r)=>a+r.watched[i]!,0):null,views)}</span>)}</div>
 {list[0].file&&/^[A-Za-z0-9_-]+$/.test(list[0].file)&&<details><summary>Xem video Drive</summary><iframe loading="lazy" className="h-80 w-full" title={id} src={'https://drive.google.com/file/d/'+list[0].file+'/preview'}/></details>}
 <p>Thu hút · {fmt(views)} lượt xem 3 giây. Giữ chân · {pct(sum(list.map(r=>({...r,views:r.watched[2]})),'views'),views)} xem đến 75% trên lượt 3 giây.</p>
 <p>Thuyết phục · {fmt(clicks)} lượt nhấp, CPC {fmt(clicks&&spend!==null?spend/clicks:null)}. Chuyển đổi · {fmt(results)} kết quả theo mục tiêu.</p>
 <p>So với kỳ trước · {videoAdvice(list,old)}</p>
 {list[0].code&&<a href={'/launcher?adAccount='+list[0].account+'&mediaCode='+list[0].code}>Tạo quảng cáo →</a>}</div>})}</section>
}
