import {ArrowUpRight} from 'lucide-react';
import {sum,type Line} from '@/lib/ops-analysis';

const groups=[
 ['đạt','Đạt KPI','#38d9b0'],
 ['chưa đạt','Chưa đạt','#fb8396'],
 ['cần theo dõi','Theo dõi','#fbc875'],
 ['chưa đủ dữ liệu','Thiếu dữ liệu','#81a9ff'],
 ['cần kiểm tra','Cần kiểm tra','#7888a5'],
];
export function OverviewCharts({rows,unit,link}:{rows:Line[];unit:string;link:(path:string,query?:Record<string,string>)=>string}){
 const campaigns=new Map<string,Line[]>();
 for(const row of rows){
  const id=row.account+':'+row.campaignId;
  if(!campaigns.has(id))campaigns.set(id,[]);
  campaigns.get(id)!.push(row);
 }
 const top=Array.from(campaigns.values(),list=>({first:list[0],amount:sum(list,'spend')}))
 .sort((a,b)=>(b.amount??-1)-(a.amount??-1)).slice(0,5);
 let end=0;
 const slices=groups.map(([status,label,color])=>{
  const n=rows.filter(r=>r.status===status).length;
  const start=end;end+=100*n/(rows.length||1);
  return {status,label,color,n,stop:color+' '+start+'% '+end+'%'};
 });
 return <div className="overview-charts">
 <section className="pulse-panel">
 <header><h2>Chi tiêu theo chiến dịch</h2><a href={link('/ad-accounts/evaluation')}>Báo cáo <ArrowUpRight size={14}/></a></header>
 <p>5 chiến dịch chi nhiều nhất · {unit||'theo kỳ đã chọn'}</p>
 {!unit?<p className="empty-view">Chọn một tài khoản có cùng đơn vị tiền để so sánh.</p>:
 top.map(({first:r,amount})=><a className="campaign-bar" key={r.account+r.campaignId} href={link('/ad-accounts/evaluation',{search:r.campaignId})}>
 <span>{r.campaign||r.campaignId}</span><b>{amount?.toLocaleString('vi-VN')??'—'}</b>
 <i><em style={{width:100*(amount??0)/(top[0].amount||1)+'%'}}/></i></a>)}
 </section>
 <section className="pulse-panel"><header><h2>Mức độ đạt KPI</h2><a href={link('/actions')}>Đề xuất <ArrowUpRight size={14}/></a></header>
 <p>Chọn một nhóm để xem từng quảng cáo</p>
 <div className="ring-layout"><div className="kpi-ring" style={{background:'conic-gradient('+slices.map(x=>x.stop).join(',')+')'}}><div><strong>{rows.length}</strong>Quảng cáo</div></div>
 <div>{slices.map(x=><a key={x.status} href={link('/ad-accounts/evaluation',{status:x.status})}><i style={{background:x.color}}/>{x.label}<b>{x.n}</b></a>)}</div></div>
 </section></div>
}
