'use client';
import {Metrics} from './Metrics';
import {useEffect,useState} from 'react';
type Period={campaign_id:string;media_code:string;since:string;until:string;pulled_at:string;data:{campaignName:string;objective:string;currency:string|null;spend:number|null;results:number|null;reach:number|null};evaluation:{status:string;reason:string;formula:string;value:number|null}};
const num=(n:number|null)=>n===null?'—':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(n);
const input='rounded-lg border border-slate-300 px-3 py-2 text-sm';
export function MediaPeriodHistory({account,refresh,latestOnly=false}:{account:string;refresh:number;latestOnly?:boolean}){
 const [periods,setPeriods]=useState<Period[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[more,setMore]=useState(false),[search,setSearch]=useState(''),[campaign,setCampaign]=useState(''),[objective,setObjective]=useState('ALL');
 useEffect(()=>{let active=true;setPeriods([]);setError('');if(!/^\d{1,30}$/.test(account))return;setLoading(true);fetch('/api/meta/evaluation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:latestOnly?'latestMediaHistory':'mediaHistory',accountId:account}),cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Không tải được lịch sử media.');return d;}).then(d=>{if(active){setPeriods(d.periods);setMore(d.more);}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[account,refresh,latestOnly]);
 const visible=periods.filter(p=>p.media_code.toLowerCase().includes(search.trim().toLowerCase())&&`${p.data.campaignName} ${p.campaign_id}`.toLowerCase().includes(campaign.trim().toLowerCase())&&(objective==='ALL'||p.data.objective===objective));
 const renderTable=()=><section className="rounded-xl border bg-white p-4 space-y-3"><div><h2 className="font-semibold">{latestOnly?'Media của lần lưu gần nhất':'Hiệu quả media theo kỳ đã lưu'}</h2><p className="mt-1 text-xs text-slate-600">{latestOnly?'Chỉ bao gồm media còn lại từ lượt lưu gần nhất của tài khoản, không phải tổng số liệu tài khoản hay toàn bộ chiến dịch. Không cộng lượt tiếp cận. Đánh giá dùng quy tắc hiện tại.':'Lọc mã media và chiến dịch để so sánh các kỳ. Mỗi dòng là số liệu nguyên kỳ Meta trả về; không cộng các kỳ hoặc cộng lượt tiếp cận. Đánh giá dùng quy tắc hiện tại.'}</p></div>
 <div className="flex flex-wrap gap-2"><input aria-label="Tìm mã media đã lưu" placeholder="Tìm mã media" className={input} value={search} onChange={e=>setSearch(e.target.value)}/><input aria-label="Tìm chiến dịch đã lưu" placeholder="Tìm chiến dịch hoặc ID" className={input} value={campaign} onChange={e=>setCampaign(e.target.value)}/><select aria-label="Lọc mục tiêu media đã lưu" className={input} value={objective} onChange={e=>setObjective(e.target.value)}><option value="ALL">Mọi mục tiêu</option>{['MESS','PURCHASES','CONVERSION','TRAFFIC'].map(o=><option key={o}>{o}</option>)}</select></div>
 {loading&&<p className="text-sm text-slate-500">Đang tải lịch sử media…</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}{more&&<p className="text-sm text-amber-700">Chỉ hiển thị 500 kỳ gần nhất; bộ lọc áp dụng trong phần này.</p>}{!loading&&!error&&!visible.length&&<p className="text-sm text-slate-500">Không có dữ liệu media đã lưu phù hợp.</p>}
 {visible.length>0&&<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50"><tr>{['Media','Chiến dịch','Mục tiêu','Kỳ dữ liệu','Chi tiêu','Kết quả','Tiếp cận','Chỉ số đánh giá','Kết luận hiện tại','Lần kéo'].map(h=><th key={h} className="p-3 whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{visible.map(p=><tr key={`${p.campaign_id}-${p.media_code}-${p.since}-${p.until}`} className="border-b border-slate-100"><td className="p-3 font-semibold">{p.media_code}<a className="mt-1 block text-xs text-blue-700 hover:underline" href={'/launcher?adAccount='+encodeURIComponent(account)+'&mediaCode='+encodeURIComponent(p.media_code)}>Tạo quảng cáo</a></td><td className="p-3">{p.data.campaignName}<span className="block text-xs text-slate-500">{p.campaign_id}</span></td><td className="p-3">{p.data.objective}</td><td className="p-3 whitespace-nowrap">{p.since} – {p.until}</td><td className="p-3">{num(p.data.spend)} {p.data.currency||''}</td><td className="p-3">{num(p.data.results)}</td><td className="p-3">{num(p.data.reach)}</td><td className="p-3">{num(p.evaluation.value)}</td><td className="p-3"><strong>{p.evaluation.status}</strong><span className="block text-xs text-slate-500">{p.evaluation.reason} {p.evaluation.formula}</span></td><td className="p-3 whitespace-nowrap">{new Date(p.pulled_at).toLocaleString('vi-VN')}</td></tr>)}</tbody></table></div>}</section>;
 if(latestOnly){
  if(loading||error||!periods.length)return <p className="pulse-panel" role="status">{error||(loading?'Đang tải số liệu…':'Chưa có media trong kỳ này.')}</p>;
  const currencies=new Set(periods.map(p=>p.data.currency));
  const currency=currencies.size===1?periods[0].data.currency:null;
  const ranked=periods.filter(p=>p.data.spend!=null).sort((a,b)=>b.data.spend!-a.data.spend!);
  const total=ranked.reduce((n,p)=>n+p.data.spend!,0);
  const statuses=[...new Set(periods.map(p=>p.evaluation.status))];
  const ranges=[...new Set(periods.map(p=>p.since+' → '+p.until))];
  return <div className="space-y-4">
   <p className="text-sm text-slate-600">{ranges.length===1?ranges[0]:'Nhiều kỳ'} · Chỉ tính các dòng media của lần lưu cuối theo quy tắc hiện tại. {more&&'Danh sách bị giới hạn.'}</p>
   <Metrics items={[
    ['Chi tiêu đã ghi nhận',currency&&ranked.length===periods.length&&ranges.length===1&&!more?num(total)+' '+currency:'—'],
    ['Chiến dịch',new Set(periods.map(p=>p.campaign_id)).size],['Mã media',new Set(periods.map(p=>p.media_code)).size],
    ['Dòng đạt',periods.filter(p=>p.evaluation.status==='đạt').length+' / '+periods.length]
   ]}/>
   <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
   <section className="pulse-panel space-y-4"><h2 className="font-bold">5 dòng chi tiêu cao nhất</h2>
   {!currency||!ranked.length||ranges.length!==1?<p>Thiếu chi tiêu, khác kỳ hoặc chưa xác định được đơn vị tiền chung.</p>:ranked.slice(0,5).map((p,i)=><div key={i}>
   <div className="flex justify-between gap-2 text-sm"><b>{p.media_code}</b><span>{num(p.data.spend)} {currency}</span></div>
   <p className="truncate text-xs text-slate-500">{p.data.campaignName} · {p.evaluation.status}</p>
   <div className="mt-2 h-2 rounded bg-slate-100"><div className="h-full rounded bg-teal-600" style={{width:100*p.data.spend!/(ranked[0].data.spend||1)+'%'}}/></div></div>)}</section>
   <section className="pulse-panel space-y-4"><h2 className="font-bold">Đánh giá theo dòng media</h2>
   {statuses.map(status=>{const count=periods.filter(p=>p.evaluation.status===status).length;return <div key={status}>
    <div className="flex justify-between"><span className="pulse-badge" data-status={status}>{status}</span><b>{count}</b></div>
    <progress className="mt-2 h-2 w-full accent-teal-600" value={count} max={periods.length}/></div>})}
   </section></div>
   <details className="pulse-panel"><summary className="cursor-pointer font-semibold">Tra cứu media trong lần lưu này</summary>{renderTable()}</details></div>
 }
 return renderTable();
}
