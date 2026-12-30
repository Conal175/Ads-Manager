'use client';
import {suggestion,type Row as Line} from '@/lib/meta-report';
import {RefreshCw} from 'lucide-react';
function sum(rows:Line[],field:keyof Line){return rows.length&&rows.every(r=>typeof r[field]==='number')?rows.reduce((v,r)=>v+Number(r[field]),0):null}
import {useEffect,useState} from 'react';
import {DailyTrend} from './DailyTrend';
import {Metrics} from './Metrics';
import {reportCsv} from '@/lib/report-export';
type RecordRow={scope:string;ref:string;kind:string;data:{market:string;product:string;source?:string;orders:number;revenue:number;cost:number;decision:string;active:boolean;notify:boolean;last?:string;error?:boolean}};
type Snapshot={lines:Line[];loaded:{time:string;account:string}[]};
type Data=Snapshot&{records:RecordRow[];accounts:string[];previous:Snapshot;previousRef:string};
const fmt=(n:number|null)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const pct=(a:number|null,b:number|null)=>a!=null&&b?fmt(a*100/b)+'%':'—';
const date=(n=0)=>new Date(Date.now()-86400000*n).toISOString().slice(0,10);
const unique=(xs:string[])=>[...new Set(xs.filter(Boolean))];
async function send(body:object){
 const res=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await res.json();if(!res.ok)throw Error(d.error);return d;
}
const key=(r:Line)=>r.account+':'+r.id;
import {ReportCharts} from './ReportCharts';
import {AdTable} from './AdTable';
import {ConnectionOverview} from './ConnectionOverview';
export function Operations(){
 const [review,setReview]=useState('');
 const [salesReady,setSalesReady]=useState(false);
 const [market,setMarket]=useState('');
 const [names,setNames]=useState<Record<string,string>>({});
 const [ids,setIds]=useState<string[]>([]),[admin,setAdmin]=useState(false),[ready,setReady]=useState(false);
 const [account,setAccount]=useState(''),[since,setSince]=useState(date(6)),[until,setUntil]=useState(date()),[version,refresh]=useState(0);
 const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [tab,setTab]=useState('Quảng cáo'),[product,setProduct]=useState(''),[goal,setGoal]=useState(''),[search,setSearch]=useState('');
 const [dim,setDim]=useState('age'),[segments,setSegments]=useState<Record<string,string>[]>([]);
 const [listError,setListError]=useState(''),[compare,setCompare]=useState(false);
 function change(ref:string){const [s,u]=ref.split('_');setSince(s);setUntil(u)}
 useEffect(()=>{let ok=true;send({action:'list'}).then(d=>{if(ok){setIds(d.accounts.map((x:{id:string})=>x.id));setNames(Object.fromEntries(d.accounts.map((x:{id:string;name:string})=>[x.id,x.name])));if(d.partial)setListError('Danh sách Meta chưa đầy đủ. Kiểm tra quyền đọc.');setAdmin(d.admin);setSalesReady(d.salesReady);const q=new URLSearchParams(window.location.search);

 if(q.get('review')==='pending')setReview('pending');
 const period=q.get('period')||'';
 if(/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(period))change(period);

 const id=q.get('account')||'';
 if(d.accounts.some((p:{id:string})=>p.id===id))setAccount(id);
 setSearch(q.get('search')||'');setProduct(q.get('product')||'');setGoal(q.get('goal')||'');setMarket(q.get('market')||'');
 setReady(true)}}).catch(()=>setNotice('Không tải được tài khoản.'));return()=>{ok=false}},[]);
 const previous=compare||review==='pending';
 useEffect(()=>{
  if(!ready)return;
  let ok=true;
  setData(undefined);setSegments([]);setNotice('');
  const accounts=account?[account]:ids;
  if(!accounts.length){setNotice('Chưa có tài khoản được cấp quyền.');return}
  if(!since||!until||since>until){setNotice('Kiểm tra khoảng ngày.');return}
  const timer=setTimeout(async()=>{
   const result:Data={lines:[],loaded:[],previous:{lines:[],loaded:[]},records:[],accounts,previousRef:''};
   const failed:string[]=[],queue=[...accounts];
   async function worker(){
    while(ok&&queue.length){
     const id=queue.shift()!;
     try{
      const current=await send({action:'read',account:id,since,until});
      if(!ok)return;
      result.lines.push(...current.lines);result.records.push(...current.records);result.loaded.push(...current.loaded);
      result.previousRef=current.previousRef;
      if(previous){
       const [start,end]=current.previousRef.split('_');
       const prior=await send({action:'compare',account:id,since:start,until:end});
       result.previous.lines.push(...prior.lines);result.previous.loaded.push(...prior.loaded);
      }
     }catch{failed.push(id)}
    }
   }
   await Promise.all([worker(),worker(),worker()]);
   if(ok){setData(result);if(failed.length)setNotice('Chưa tải đủ dữ liệu Meta cho '+failed.join(', ')+'. Kiểm tra quyền và khoảng ngày.')}
  },300);
  return ()=>{ok=false;clearTimeout(timer)};
 },[ready,ids,account,since,until,version,previous]);
 async function run(fn:()=>Promise<void>,msg='Đã cập nhật.'){
  setBusy(true);setNotice('');
  try{await fn();setNotice(msg);refresh(v=>v+1)}catch(e){setNotice(e instanceof Error?e.message:'Không thể cập nhật.')}finally{setBusy(false)}
 }
 function mutate(action:string,extra:object){return send({action,since,until,account,...extra})}
 const lines=data?.lines??[];
 const markets=new Map(data?.records.filter(x=>x.kind==='market').map(x=>[x.scope,x.data.market]));
 const filter=(r:Line)=>(!market||markets.get(r.account)===market)&&(!product||r.product===product)&&(!goal||r.objective===goal)&&[r.name,r.id,r.campaign,r.code,r.set].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 const rows=lines.filter(filter).sort((a,b)=>(b.spend??0)-(a.spend??0));
 const prev=data?.previous.lines??[];
 const old=new Map(prev.map(r=>[key(r),r]));
 const currencies=unique(rows.map(r=>r.currency));
 const unit=currencies.length===1&&rows.every(r=>r.currency)?currencies[0]:'';
 const spend=unit?sum(rows,'spend'):null;
 const schedule=data?.records.find(r=>r.kind==='schedule'&&r.scope===account)?.data;
 const decisions=data?.records.filter(r=>r.kind==='decision')??[];
 const decided=(r:Line)=>decisions.find(d=>d.scope===r.account&&d.ref.endsWith(':'+r.id))?.data.decision;

 const [filters,show]=useState(false);
 const isTable=tab==='Quảng cáo'||tab==='Video';
 const subset=tab==='Video'?rows.filter(r=>r.videoId||r.file||r.views!==null||r.thruplay!==null):rows;
 const done=(r:Line)=>!!decided(r)&&decided(r)!=='Mở lại';
 const pending=(r:Line)=>!done(r)&&!!suggestion(r,old.get(key(r)));
 const displayed=subset.filter(r=>!review||(review==='pending'?pending(r):done(r)));
 const clicks=sum(displayed,'linkClicks'),impressions=sum(displayed,'impressions');
 const currency=displayed[0]?.currency;
 const total=currency&&displayed.every(r=>r.currency===currency)?fmt(sum(displayed,'spend'))+' '+currency:'—';
 function reset(){setSearch('');setGoal('');setProduct('');setMarket('');setReview('')}
 function choose(id:string){
  setAccount(id);setNotice('');

 }
 async function download(excel=false){
 const cells=[['Từ','Đến','Tài khoản','Chiến dịch','Nhóm','Quảng cáo','ID','Mục tiêu Meta','Tối ưu','Sự kiện','Chi tiêu','Tiền','Chỉ số','Kết quả','Giá/KQ','Hiển thị','Tiếp cận','Nhấp liên kết','CTR %','CPM','CPC','Hội thoại','Mua hàng','Đăng ký','Xem trang đích','ThruPlay','Video ID'],...displayed.map(r=>[since,until,r.account,r.campaign,r.set,r.name,r.id,r.campaignGoal,r.opt,r.event,r.spend,r.currency,r.objective,r.results,r.value,r.impressions,r.reach,r.linkClicks,r.linkCtr,r.cpm,r.linkCpc,r.messages,r.purchases,r.registrations,r.landing,r.thruplay,r.videoId])];
  const blob=excel?new Blob([new Uint8Array((await import('@/lib/ops-excel')).makeExcel(cells))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}):new Blob([reportCsv(cells)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ads-'+since+'-'+until+(excel?'.xlsx':'.csv');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const sales=data?.records.filter(r=>r.kind==='sale'&&(!market||markets.get(r.scope)===market)&&(!product||r.data.product===product))??[];
 const actual=(k:'revenue'|'orders'|'cost')=>sales.length?sales.reduce((n,r)=>n+r.data[k],0):null;
 const rev=actual('revenue'),cost=actual('cost');
 const comparable=!lines.some(r=>!r.product&&r.spend!==0)&&account&&product&&!search&&!goal&&unit==='VND'&&sales.length===(Date.parse(until)-Date.parse(since))/86400000+1;

 return <div className="ops monitor space-y-4">
 <header className="monitor-head"><h1>Báo cáo quảng cáo</h1>
 <div className="pulse-tools">
 {isTable&&<select aria-label="Xuất bảng" value="" disabled={!displayed.length||busy} onChange={e=>download(e.target.value==='xlsx')}><option value="" disabled>Xuất bảng</option><option value="xlsx">Excel</option><option value="csv">CSV</option></select>}
 <button className="pulse-primary" disabled={busy||!ready} onClick={()=>refresh(v=>v+1)}><RefreshCw size={16}/>{previous?'Đồng bộ hai kỳ':'Đồng bộ Meta'}</button></div></header>
 <fieldset disabled={busy} className="space-y-3">
 <div className="pulse-tools">
 <select aria-label="Tài khoản" value={account} onChange={e=>choose(e.target.value)}><option value="">Tất cả tài khoản</option>{unique([...ids,account]).map(x=><option key={x} value={x}>{names[x]?names[x]+' · '+x:x}</option>)}</select>
 <select aria-label="Khoảng ngày" value="" onChange={e=>{const v=e.target.value;if(!v)return;if(v.includes('_'))change(v);else {setSince(date(+v===1?1:Math.max(0,+v-1)));setUntil(date(+v===1?1:0))}}}>
 <option value="">{since} → {until}</option>{[0,1,3,7,14,30].map(n=><option key={n} value={n}>{n===0?'Hôm nay':n===1?'Hôm qua':n+' ngày'}</option>)}
 </select>
 {isTable&&<button aria-pressed={previous} disabled={review==='pending'} onClick={()=>setCompare(v=>!v)}>So kỳ trước</button>}
 {isTable&&<input aria-label="Tìm quảng cáo" type="search" placeholder="Tên hoặc ID quảng cáo" value={search} onChange={e=>setSearch(e.target.value)}/>}
 <button aria-expanded={filters} onClick={()=>show(!filters)}>{[product,goal,market].filter(Boolean).join(' · ')||'Bộ lọc'}</button>
 {(goal||product||market||search||review)&&<button onClick={reset}>Xóa lọc</button>}
 </div>
 {filters&&<div className="pulse-tools">
 <input aria-label="Từ" type="date" value={since} onChange={e=>setSince(e.target.value)}/><input aria-label="Đến" type="date" value={until} onChange={e=>setUntil(e.target.value)}/>

 <select value={product} onChange={e=>setProduct(e.target.value)}><option value="">Mọi sản phẩm</option>{unique([...lines.map(r=>r.product),product]).map(x=><option key={x}>{x}</option>)}</select>
 <select value={goal} onChange={e=>setGoal(e.target.value)}><option value="">Mọi loại kết quả</option>{unique([...lines.map(r=>r.objective),goal]).map(x=><option key={x}>{x}</option>)}</select>
 <details><summary>Quản lý tài khoản và lịch đồng bộ</summary> <div className="pulse-tools"> {admin&&<button onClick={()=>{const v=prompt('ID tài khoản quảng cáo')?.trim().replace(/^act_/,'');if(v&&/^\d+$/.test(v))choose(v)}}>+ TKQC</button>} {account&&admin&&<button onClick={()=>{const market=prompt('Gắn nhãn thị trường cho toàn TKQC '+account,markets.get(account)||'')?.trim();if(market)void run(async()=>{await mutate('market',{market})})}}>Gán thị trường</button>} </div> {admin&&account&&<details><summary>Tự động đồng bộ hôm qua {schedule?.active?'· Đang bật':'· Tắt'}</summary> <div className="pulse-tools mt-2"><button onClick={()=>run(async()=>{await mutate('schedule',{schedule:{active:!schedule?.active,notify:false}})})}>{schedule?.active?'Tắt lịch':'Bật lịch hàng ngày'}</button> {schedule?.active&&<button onClick={()=>{if(confirm('Thay đổi gửi báo cáo hàng ngày cho TKQC này tới Telegram đã cấu hình?'))void run(async()=>{await mutate('schedule',{schedule:{active:true,notify:!schedule.notify}})})}}>{schedule.notify?'Tắt':'Bật'} báo cáo Telegram</button>}</div><p>{schedule?.error?'Lần đồng bộ gần nhất lỗi. ':schedule?.last?'Kỳ gần nhất '+schedule.last+' · ':''}Cần CRON_SECRET trên Vercel. Chỉ gửi tới kênh đã cấu hình.</p></details>}</details>{admin&&<details><summary>Kết nối</summary><ConnectionOverview/></details>}</div>}</fieldset>
 {listError&&<p role="alert">{listError}</p>}
 {notice&&<p role="status">{notice}</p>}
 {(!data||busy)&&!notice&&<p role="status">Đang tải…</p>}
 {data&&<fieldset disabled={busy} className="min-w-0 space-y-4">

 <div className="pulse-tools">
 <select aria-label="Kiểu báo cáo" value={tab} onChange={e=>{setTab(e.target.value);reset()}}>{['Quảng cáo','Video','Theo ngày','Đối tượng','Doanh thu'].map(x=><option key={x}>{x==='Quảng cáo'?'Chiến dịch':x}</option>)}</select>
 {isTable&&<select aria-label="Lọc đề xuất" value={review} onChange={e=>setReview(e.target.value)}>
 <option value="">Tất cả ({subset.length})</option><option value="pending">Có đề xuất ({subset.filter(pending).length})</option><option value="done">Đã xử lý / bỏ qua</option></select>}
 {isTable&&<div className="ad-totals"><span>Chi tiêu<b>{total}</b></span><span>Hiển thị<b>{fmt(impressions)}</b></span><span>Nhấp<b>{fmt(clicks)}</b></span><span>CTR<b>{pct(clicks,impressions)}</b></span></div>}
 </div>
 {tab==='Doanh thu'?<section className="pulse-panel space-y-4">
 <h2>Đối soát theo sản phẩm và tài khoản · VND</h2>
 {admin&&<details><summary>Kết nối CRM · {salesReady?'Đã cấu hình khóa':'Chưa cấu hình khóa'}</summary><p>Gửi tổng từng ngày đến POST /api/operations/sales bằng Authorization Bearer với ADS_SALES_SECRET từ máy chủ (ít nhất 32 ký tự). Không gửi thông tin cá nhân. Bản nhập tay được ưu tiên.</p><code className="break-all">{JSON.stringify({account:account||'123',date:until,product:product||'GI',orders:2,revenue:800000,cost:300000})}</code></details>}
 <Metrics items={[[ 'Đơn chốt',fmt(actual('orders'))],['Doanh thu',fmt(rev)],['ROAS',comparable&&spend&&rev!==null?fmt(rev/spend):'—'],['Lãi sau quảng cáo',comparable&&rev!==null&&cost!==null&&spend!==null?fmt(rev-cost-spend):'—']]}/>
 <p>Chi phí / đơn chốt {fmt(comparable&&spend!==null&&actual('orders')?spend/actual('orders')!:null)} ₫ · Lợi nhuận = doanh thu thuần − chi phí ngoài quảng cáo − chi tiêu.</p>
 <p>{sales.length} bản ngày. Chọn 1 TKQC, 1 sản phẩm, gán đủ chiến dịch có chi tiêu, bỏ các bộ lọc khác và nhập đủ ngày để đối soát. Doanh thu chỉ tính số đã nhập.</p>
 {admin&&account&&<form className="pulse-tools" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const sale={date:f.get('date'),product:String(f.get('sku')).toUpperCase(),orders:Number(f.get('orders')),revenue:Number(f.get('revenue')),cost:Number(f.get('cost'))};if(confirm('Lưu hoặc thay số liệu ngày '+sale.date+' cho '+sale.product+'?'))void run(async()=>{await mutate('sale',{sale})})}}>
 <input required type="date" name="date" min={since} max={until} defaultValue={until}/><input name="sku" required defaultValue={product} placeholder="Mã sản phẩm"/>
 {['Đơn chốt','Doanh thu thuần','Chi phí ngoài ads'].map((l,i)=><input key={l} required min="0" type="number" name={['orders','revenue','cost'][i]} placeholder={l}/>)}<button>Lưu ngày</button></form>}
 {sales.map(s=><p key={s.ref+s.scope}>{s.data.source==='crm'?'CRM':'Nhập tay'} · {s.scope} · {s.ref} · {s.data.orders} đơn · {fmt(s.data.revenue)} ₫</p>)}</section>:
 tab==='Theo ngày'?account?<DailyTrend key={account+since+until} account={account} since={since} until={until}/>:<p>Chọn một tài khoản để xem theo ngày.</p>:
 tab==='Đối tượng'?<section className="pulse-panel space-y-3"><div className="pulse-tools"><select value={dim} onChange={e=>{setDim(e.target.value);setSegments([])}}>{Object.entries({country:'Thị trường',age:'Tuổi',gender:'Giới tính',region:'Khu vực',publisher_platform:'Nền tảng',platform_position:'Vị trí'}).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
 <button disabled={!account} onClick={async()=>{setBusy(true);setNotice('');try{setSegments((await mutate('dimension',{dimension:dim})).rows)}catch{setNotice('Meta không trả phân tích này.')}finally{setBusy(false)}}}>Tải phân tích toàn TKQC</button></div><p>Chọn một tài khoản. Phân tích này không lọc theo sản phẩm.</p>
 {segments.map((s,i)=><div key={i}>{s[dim]} · {s.spend} {s.account_currency} · CTR {pct(Number(s.inline_link_clicks),Number(s.impressions))}</div>)}</section>:

 !displayed.length?<section className="pulse-panel">{!data.loaded.length?'Chưa tải được dữ liệu Meta.':!lines.length?'Không có quảng cáo trong kỳ.':review==='pending'?'Không có đề xuất phù hợp. Đồng bộ hai kỳ để so sánh.':'Không có quảng cáo phù hợp.'}</section>:
 <><ReportCharts rows={displayed}/><AdTable key={JSON.stringify([search,product,goal,review,tab])} rows={displayed} old={old} account={account} names={names} video={tab==='Video'} decided={decided} save={(r,decision)=>run(()=>mutate('decision',{account:r.account,id:r.id,decision}))}/></>}
 {isTable&&<small>{data.loaded.length}/{account?1:data.accounts.length} tài khoản có dữ liệu · — thiếu số liệu {previous&&' · So với '+data.previousRef.replace('_',' → ')}</small>}
 </fieldset>}</div>
}
