'use client';
import {campaigns,suggestion,type Row as Line} from '@/lib/meta-report';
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
export function Operations({mode}:{mode:'home'|'actions'|'report'}){
 const [salesReady,setSalesReady]=useState(false);
 const [market,setMarket]=useState('');
 const [names,setNames]=useState<Record<string,string>>({});
 const [periods,setPeriods]=useState<{scope:string;ref:string}[]>([]),[admin,setAdmin]=useState(false),[ready,setReady]=useState(false);
 const [account,setAccount]=useState(''),[since,setSince]=useState(date(6)),[until,setUntil]=useState(date()),[version,refresh]=useState(0);
 const [data,setData]=useState<Data>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [tab,setTab]=useState(mode==='actions'?'Chờ xử lý':'Quảng cáo'),[product,setProduct]=useState(''),[goal,setGoal]=useState(''),[search,setSearch]=useState('');
 const [dim,setDim]=useState('age'),[segments,setSegments]=useState<Record<string,string>[]>([]);
 function change(ref:string){const [s,u]=ref.split('_');setSince(s);setUntil(u)}
 useEffect(()=>{let ok=true;send({action:'list'}).then(d=>{if(ok){setPeriods(d.periods);setAdmin(d.admin);setSalesReady(d.salesReady);const q=new URLSearchParams(window.location.search);
 const period=q.get('period')||'';
 if(/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(period))change(period);
 else if(d.periods[0]?.ref)change(d.periods[0].ref);
 const id=q.get('account')||'';
 if(d.periods.some((p:{scope:string})=>p.scope===id))setAccount(id);
 setSearch(q.get('search')||'');setProduct(q.get('product')||'');setGoal(q.get('goal')||'');setMarket(q.get('market')||'');
 setReady(true)}}).catch(()=>setNotice('Không tải được danh sách kỳ.'));return()=>{ok=false}},[]);
 useEffect(()=>{if(!ready)return;let ok=true;setData(undefined);setSegments([]);setLimit(12);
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
 const filter=(r:Line)=>(!market||markets.get(r.account)===market)&&(!product||r.product===product)&&(!goal||r.objective===goal)&&[r.name,r.id,r.campaign,r.code,r.set].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 const rows=lines.filter(filter).sort((a,b)=>(b.spend??0)-(a.spend??0));
 const prev=data?.previous.lines.filter(filter)??[];
 const old=new Map(prev.map(r=>[key(r),r]));
 const currencies=unique(rows.map(r=>r.currency));
 const unit=currencies.length===1&&rows.every(r=>r.currency)?currencies[0]:'';
 const spend=unit?sum(rows,'spend'):null;
 const schedule=data?.records.find(r=>r.kind==='schedule'&&r.scope===account)?.data;
 const decisions=data?.records.filter(r=>r.kind==='decision')??[];
 const decided=(r:Line)=>decisions.find(d=>d.scope===r.account&&d.ref.endsWith(':'+r.id))?.data.decision;
 const [limit,setLimit]=useState(12);
 const [filters,show]=useState(false);
 const tabs=mode==='report'?['Quảng cáo','Video','Theo ngày','Đối tượng','Doanh thu']:mode==='actions'?['Chờ xử lý','Lịch sử']:[];
 const displayed=tab==='Video'?rows.filter(r=>r.videoId||r.file||r.views!==null||r.thruplay!==null):mode==='actions'?rows.filter(r=>tab==='Lịch sử'?decided(r)&&decided(r)!=='Mở lại':(!decided(r)||decided(r)==='Mở lại')&&suggestion(r,old.get(key(r)))):rows;
 const groups=unique(rows.map(r=>JSON.stringify([r.objective,r.currency]))).map(k=>rows.filter(r=>JSON.stringify([r.objective,r.currency])===k));
 const clicks=sum(rows,'linkClicks'),impressions=sum(rows,'impressions');
 const url=(path:string,query=search)=>path+'?'+new URLSearchParams({period:since+'_'+until,account,goal,market,product,search:query});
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
 <header className="monitor-head"><div><span className="eyebrow">THEO DÕI / META ADS</span><h1>{{home:'Tổng quan',actions:'Đề xuất',report:'Báo cáo'}[mode]}</h1></div>
 <button className="pulse-primary" disabled={busy||!data} onClick={()=>run(()=>sync(mode==='actions'))}><RefreshCw size={16}/>{mode==='actions'?'Đồng bộ hai kỳ':'Đồng bộ Meta'}</button></header>
 <fieldset className="pulse-panel space-y-3" disabled={busy}>
 <div className="pulse-tools">
 <select aria-label="Tài khoản" value={account} onChange={e=>setAccount(e.target.value)}><option value="">Tất cả tài khoản</option>{unique([...periods.map(p=>p.scope),account]).map(x=><option key={x} value={x}>{names[x]||x}</option>)}</select>
 <select aria-label="Khoảng ngày" value="" onChange={e=>{const v=e.target.value;if(!v)return;if(v.includes('_'))change(v);else {setSince(date(+v===1?1:Math.max(0,+v-1)));setUntil(date(+v===1?1:0))}}}>
 <option value="">{since} → {until}</option>{[0,1,3,7,14,30].map(n=><option key={n} value={n}>{n===0?'Hôm nay':n===1?'Hôm qua':n+' ngày'}</option>)}
 <optgroup label="Kỳ đã lưu">{unique(periods.map(p=>p.ref)).map(x=><option key={x} value={x}>{x.replace('_',' → ')}</option>)}</optgroup></select>
 <button aria-expanded={filters} onClick={()=>show(!filters)}>Bộ lọc</button>
 {(goal||product||market||search)&&<button onClick={()=>{setProduct('');setGoal('');setMarket('');setSearch('')}}>Bỏ lọc · {[goal,product,market,search].filter(Boolean).join(' / ')}</button>}</div>
 {filters&&<div className="pulse-tools">
 <input aria-label="Từ" type="date" value={since} onChange={e=>setSince(e.target.value)}/><input aria-label="Đến" type="date" value={until} onChange={e=>setUntil(e.target.value)}/>

 <select value={product} onChange={e=>setProduct(e.target.value)}><option value="">Mọi sản phẩm</option>{unique([...lines.map(r=>r.product),product]).map(x=><option key={x}>{x}</option>)}</select>
 <select value={goal} onChange={e=>setGoal(e.target.value)}><option value="">Mọi loại kết quả</option>{unique([...lines.map(r=>r.objective),goal]).map(x=><option key={x}>{x}</option>)}</select>
 <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tên hoặc ID quảng cáo"/><details><summary>Quản lý tài khoản và lịch đồng bộ</summary> <div className="pulse-tools">  {admin&&<button onClick={()=>run(async()=>{  const response=await fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'accounts'})});  const d=await response.json();if(!response.ok)throw Error(d.error);  setNames(Object.fromEntries(d.accounts.map((a:{id:string;name:string})=>[a.id,a.name])));  setPeriods(old=>[...old,...d.accounts.map((a:{id:string})=>({scope:a.id,ref:''}))]); },'Đã tải danh sách TKQC (tối đa 100).')}>Tìm TKQC Meta</button>} {admin&&<button onClick={()=>{const v=prompt('ID tài khoản quảng cáo')?.trim().replace(/^act_/,'');if(v&&/^\d+$/.test(v))setAccount(v)}}>+ TKQC</button>} {account&&admin&&<button onClick={()=>{const market=prompt('Gắn nhãn thị trường cho toàn TKQC '+account,markets.get(account)||'')?.trim();if(market)void run(async()=>{await mutate('market',{market})})}}>Gán thị trường</button>} {data&&<button onClick={()=>run(()=>sync(true))}>Lấy cả kỳ trước</button>}</div> {admin&&account&&<details><summary>Tự động đồng bộ hôm qua {schedule?.active?'· Đang bật':'· Tắt'}</summary> <div className="pulse-tools mt-2"><button onClick={()=>run(async()=>{await mutate('schedule',{schedule:{active:!schedule?.active,notify:false}})})}>{schedule?.active?'Tắt lịch':'Bật lịch hàng ngày'}</button> {schedule?.active&&<button onClick={()=>{if(confirm('Thay đổi gửi báo cáo hàng ngày cho TKQC này tới Telegram đã cấu hình?'))void run(async()=>{await mutate('schedule',{schedule:{active:true,notify:!schedule.notify}})})}}>{schedule.notify?'Tắt':'Bật'} báo cáo Telegram</button>}</div><p>{schedule?.error?'Lần đồng bộ gần nhất lỗi. ':schedule?.last?'Kỳ gần nhất '+schedule.last+' · ':''}Cần CRON_SECRET trên Vercel. Chỉ gửi tới kênh đã cấu hình.</p></details>}</details></div>}</fieldset>
 {notice&&<p role="status">{notice}</p>}
 {(!data||busy)&&!notice&&<p role="status">Đang tải…</p>}
 {data&&<fieldset disabled={busy} className="min-w-0 space-y-4">
 <div className="pulse-tools">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setLimit(12)}}>{t}</button>)}
 <small>{data.loaded.length}/{account?1:data.accounts.length} tài khoản có dữ liệu {data.loaded.length>0&&' · '+new Date(data.loaded.map(a=>a.time).sort()[0]).toLocaleString('vi-VN')}</small></div>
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
 !rows.length&&!(search&&mode==='report')?<div className="pulse-panel">{lines.length?'Không khớp bộ lọc.':data.loaded.length?'Meta không trả quảng cáo trong kỳ.':'Chọn kỳ đã lưu hoặc đồng bộ Meta để lấy số liệu.'}</div>:
 mode==='home'?<>
 <Metrics items={[[ 'Chi tiêu',fmt(spend)+' '+unit],['Hiển thị',fmt(impressions)],['Nhấp liên kết',fmt(clicks)],['CTR liên kết',pct(clicks,impressions)]]}/>
 <section className="pulse-panel space-y-4"><h2>Chi tiêu theo loại kết quả</h2>
 {groups.map(g=>{
 const first=g[0],total=sum(g,'spend'),n=first.objective==='Tiếp cận'&&g.length>1?null:sum(g,'results');
 return <div key={JSON.stringify([first.objective,first.currency])}>
 <div className="flex flex-wrap justify-between gap-2"><b>{first.objective||'Chưa rõ sự kiện'} · {g.length} quảng cáo</b><span>{fmt(total)} {first.currency}</span></div>
 {spend!==null&&spend>0&&total!==null&&<div className="my-2 h-1 rounded bg-slate-700"><div className="h-full rounded bg-teal-400" style={{width:total/spend*100+'%'}}/></div>}
 <small>{fmt(n)} kết quả · {fmt(n&&total!==null?total/n:null)} {first.currency} / kết quả</small></div>})}
 <details><summary>Sự kiện ghi nhận trên tất cả quảng cáo</summary>
 {(['messages','purchases','registrations','landing'] as const).map((field,i)=>{
 const found=rows.filter(r=>r[field]!==null);
 return <p key={field}>{['Hội thoại','Mua hàng','Đăng ký','Xem trang đích'][i]} · {fmt(sum(found,field))} ({found.length}/{rows.length} quảng cáo có số liệu)</p>})}</details>
 <div className="pulse-tools"><a href={url('/ad-accounts/evaluation')}>Xem báo cáo →</a><a href={url('/actions')}>Xem đề xuất →</a></div></section>
 </>:mode==='actions'?<>
 <p>So với {data.previousRef.replace('_',' → ')} · {rows.filter(r=>old.has(key(r))).length}/{rows.length} quảng cáo có dữ liệu cả hai kỳ.</p>
 {!displayed.length&&<p className="pulse-panel">{tab==='Lịch sử'?'Chưa xử lý đề xuất nào.':'Chưa có đề xuất. Đồng bộ hai kỳ để so sánh cùng quảng cáo.'}</p>}
 {displayed.slice(0,limit).map(r=><article key={key(r)} className="pulse-panel space-y-2">
 <h2>{r.name}</h2><p>{tab==='Lịch sử'?decided(r):suggestion(r,old.get(key(r)))}</p>
 <small>{r.campaign} · Đã chi {fmt(r.spend)} {r.currency} · {r.objective||'Chưa rõ'} {fmt(r.results)}</small>
 {old.get(key(r))?.objective===r.objective&&old.get(key(r))?.currency===r.currency&&<p>Giá / kết quả kỳ trước → kỳ này · {fmt(old.get(key(r))!.value)} → {fmt(r.value)} {r.currency}</p>}
 <div className="pulse-tools"><a href={url('/ad-accounts/evaluation',r.id)}>Chi tiết →</a>
 {(tab==='Lịch sử'?['Mở lại']:['Đã xử lý','Bỏ qua']).map(decision=><button key={decision} onClick={()=>run(()=>mutate('decision',{account:r.account,id:r.id,decision}))}>{decision}</button>)}</div></article>)}
 </>:<>
 <div className="pulse-tools"><input placeholder="Tìm quảng cáo hoặc ID" value={search} onChange={e=>setSearch(e.target.value)}/><button onClick={()=>download(true)}>Excel</button><button onClick={()=>download()}>CSV</button></div>
 <section className="pulse-panel space-y-2">
 {displayed.slice(0,limit).map(r=><details key={key(r)} className="border-b border-slate-700 py-3">
 <summary className="grid cursor-pointer grid-cols-2 items-center gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
 <div className="min-w-0"><b className="block truncate">▸ {r.name}</b><small>{campaigns[r.campaignGoal]||r.campaignGoal||'Chưa rõ mục tiêu'}</small></div>
 <div><small>Chi tiêu</small><div>{fmt(r.spend)} {r.currency}</div></div>
 {tab==='Video'?<><div><small>Xem 3 giây</small><div>{fmt(r.views)}</div></div><div><small>ThruPlay</small><div>{fmt(r.thruplay)}</div></div></>:<>
 <div><small>{r.objective||'Chưa rõ sự kiện'}</small><div>{fmt(r.results)}</div></div>
 <div><small>Giá / kết quả</small><div>{fmt(r.value)}</div></div></>}</summary>
 <div className="mt-4 space-y-2 break-words text-sm"><p>{r.campaign} / {r.set} / {r.name} · {r.id}</p>
 <p>Meta · {r.campaignGoal||'—'} / {r.opt||'—'} / {r.event||'—'}</p>
 <p>Hiển thị {fmt(r.impressions)} · Tiếp cận {fmt(r.reach)} · Tần suất {fmt(r.frequency)} · CPM {fmt(r.cpm)}</p>
 <p>Nhấp liên kết {fmt(r.linkClicks)} · CTR {fmt(r.linkCtr)}% · CPC {fmt(r.linkCpc)} · Xem trang đích {fmt(r.landing)}</p>
 <p>Hội thoại {fmt(r.messages)} · Đăng ký {fmt(r.registrations)} · Mua hàng {fmt(r.purchases)} · Lead {fmt(r.leads)}</p>
 {tab==='Video'&&<><p>Video {r.videoId||r.code||'—'} · Tỷ lệ xem 3 giây {pct(r.views,r.impressions)}</p><p>{[25,50,75,95].map((n,i)=>'Xem '+n+'% · '+fmt(r.watched[i])).join(' / ')}</p>
 {r.file&&/^[\w-]+$/.test(r.file)&&<a href={'https://drive.google.com/file/d/'+r.file+'/view'}>Xem video Drive</a>}</>}
 </div></details>)}
 {!displayed.length&&<p>{tab==='Video'?'Chưa có dữ liệu video.':'Không có quảng cáo phù hợp.'}</p>}
 </section></>}
 {mode!=='home'&&['Quảng cáo','Video','Chờ xử lý','Lịch sử'].includes(tab)&&displayed.length>limit&&<button onClick={()=>setLimit(limit+12)}>Xem thêm ({displayed.length-limit})</button>}
 <small>— Thiếu dữ liệu hoặc không thể gộp. Chi phí hiển thị theo tiền tệ tài khoản.</small>
 </fieldset>}</div>
}
