import {groupRows} from '@/lib/report-tree';
import type {Row} from '@/lib/meta-report';
export function ReportCharts({rows}:{rows:Row[]}){
 const groups=groupRows(rows,0);
 const currencies=new Set(rows.map(r=>r.currency));
 function chart(metric:'spend'|'linkCtr',label:string){
  const top=groups.filter(g=>g[metric]!==null).sort((a,b)=>b[metric]!-a[metric]!).slice(0,5);
  return <section><h3>{label}</h3>
   {metric==='spend'&&currencies.size>1?'Chọn một đơn vị tiền để so sánh.':!top.length?'Chưa có dữ liệu':top.map(g=>
   <div key={g.id} title={g.name}><span>{g.name}</span><i style={{width:(100*g[metric]!/(top[0][metric]||1))+'%'}}/><b>{g[metric]!.toLocaleString('vi-VN',{maximumFractionDigits:2})}{metric==='spend'?' '+g.currency:'%'}</b></div>)}</section>;
 }
 return <details className="chart-block"><summary>Biểu đồ chiến dịch · Top 5</summary>
 <div>{chart('spend','Chi tiêu')}{chart('linkCtr','CTR liên kết')}</div></details>
}
