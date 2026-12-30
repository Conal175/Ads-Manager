import {Popup} from './Panels';
import {useState,useEffect} from 'react';
import {adKey,rank,scores,videoAd,fmt,type Metric,type Day} from '@/lib/report-stats';
import type {Row} from '@/lib/meta-report';
const unique=(xs:string[])=>[...new Set(xs.filter(Boolean))];
export function ReportCharts({rows,old,daily,open,names,uid}:{uid:string;rows:Row[];old:Map<string,Row>;daily:Day[];open:(id:string)=>void;names:Record<string,string>}){
 const [mode,change]=useState('top'),[level,setLevel]=useState('ad'),[metric,setMetric]=useState<Metric>('value');
 const [limit,count]=useState(5),[min,threshold]=useState(3),[segment,choose]=useState(''),[account,pick]=useState(''),[sku,product]=useState(''),[format,media]=useState(''),[panel,right]=useState('daily');
 const storage='charts-v1:'+uid;
 const [loaded,ready]=useState(false);
 useEffect(()=>{try{const raw=localStorage.getItem(storage);if(raw){const v=JSON.parse(raw);change(v.mode);setLevel(v.level);setMetric(v.metric);count(v.limit);threshold(v.min);choose(v.segment);media(v.format);right(v.panel)}}catch{}ready(true)},[storage]);
 useEffect(()=>{if(loaded)try{localStorage.setItem(storage,JSON.stringify({mode,level,metric,limit,min,segment,format,panel}))}catch{}},[loaded,storage,mode,level,metric,limit,min,segment,format,panel]);
 const group=(r:Row)=>JSON.stringify([r.objective,r.currency,r.indicator]);
 const candidates=rows.filter(r=>r.objective&&r.objective!=='Nhiều loại'&&r.currency&&(!account||account===r.account)&&(!sku||sku===r.product)&&(mode==='video'?videoAd(r):!format||(format==='video'?videoAd(r):/_IMG$/i.test(r.name))));
 const options=unique(candidates.map(group)).sort((a,b)=>candidates.filter(r=>group(r)===b&&r.results).length-candidates.filter(r=>group(r)===a&&r.results).length);
 const selected=options.includes(segment)?segment:options[0];
 const list=candidates.filter(r=>group(r)===selected);
 const best=rank(list,level,metric,min,old,mode).slice(0,limit);
 const ids=new Set(list.map(adKey));
 const days=new Map<string,Day[]>();
 for(const d of daily)if(ids.has(adKey(d)))days.set(d.date,[...(days.get(d.date)||[]),d]);
 const points=[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,ds])=>{
  const total=(k:'spend'|'results')=>ds.every(d=>d[k]!=null)?ds.reduce((s,d)=>s+d[k]!,0):null;
  return {date,spend:total('spend'),results:list[0]?.objective==='Tiếp cận'&&ds.length>1?null:total('results')};
 });
 const shares=unique(list.map(x=>x.campaignId)).map(id=>{const ads=list.filter(r=>r.campaignId===id);return {name:ads[0].campaign,v:ads.reduce((s,a)=>s+(a.spend||0),0)}}).sort((a,b)=>b.v-a.v);
 const total=shares.reduce((s,r)=>s+r.v,0);
 function line(k:'spend'|'results',color:string){
  const max=Math.max(1,...points.map(p=>p[k]||0));
  const coords=(i:number)=>[10+i*380/Math.max(1,points.length-1),137-(points[i][k]||0)*125/max];
  return points.map((p,i)=>{const [x,y]=coords(i),[a,b]=coords(Math.max(0,i-1));return p[k]===null?null:<g key={p.date}>{i>0&&points[i-1][k]!==null&&<line x1={a} y1={b} x2={x} y2={y} stroke={color} strokeWidth="2"/>}<circle cx={x} cy={y} r={3} fill={color}><title>{p.date} · {fmt(p[k])}</title></circle></g>});
 }
 return <section className="report-viz">
 <div className="pulse-tools"><strong>{selected?JSON.parse(selected).slice(0,2).join(" · "):"Hiệu quả quảng cáo"}</strong><Popup title="Tùy chỉnh biểu đồ">
 <select aria-label="Mục tiêu và tiền tệ" value={selected||''} onChange={e=>choose(e.target.value)}>{options.map(v=><option key={v} value={v}>{JSON.parse(v).slice(0,2).filter(Boolean).join(' · ')}</option>)}</select>
 <small>≥ {min} kết quả · {list.length} bài</small><div className="pulse-tools">
 <select value={account} onChange={e=>pick(e.target.value)}><option value="">Mọi tài khoản</option>{unique(rows.map(r=>r.account)).map(x=><option key={x} value={x}>{names[x]||x}</option>)}</select>
 <select value={sku} onChange={e=>product(e.target.value)}><option value="">Mọi sản phẩm</option>{unique(rows.map(r=>r.product)).map(x=><option key={x}>{x}</option>)}</select>
 <select disabled={mode==='video'} value={format} onChange={e=>media(e.target.value)}><option value="">Mọi định dạng</option><option value="video">Video</option><option value="img">Ảnh (_IMG)</option></select>
 <label>Tối thiểu <input style={{width:76}} type="number" min={0} value={min} onChange={e=>threshold(Math.max(0,Number(e.target.value)))}/> kết quả</label></div>

 <select value={mode} onChange={e=>{change(e.target.value);setLevel('ad');media('')}}><option value="top">TOP hiệu quả</option><option value="video">TOP bài video</option><option value="drop">Giá/KQ tăng (%)</option></select>
 <select value={level} onChange={e=>setLevel(e.target.value)}><option value="ad">Quảng cáo</option><option value="campaign">Chiến dịch</option><option value="set">Nhóm</option></select>
 <select value={limit} onChange={e=>count(+e.target.value)}>{[5,10,20].map(n=><option key={n} value={n}>Top {n}</option>)}</select>
 {mode!=='drop'&&<select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>{Object.entries(scores).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>}</Popup></div><div className="viz-panels"><section><strong>{mode==="drop"?"Giá/KQ tăng":"Top "+limit+" · "+scores[metric]}</strong>
 {!best.length&&<p>{mode==='drop'&&!old.size?'Chọn So kỳ trước rồi lấy dữ liệu.':'Chưa đủ số liệu với ngưỡng '+min+' kết quả.'}</p>}
 {best.map((g,i)=>{
 const bar=<><span>{i+1}. {g.name}</span><i style={{width:100*g.v/(Math.max(...best.map(x=>x.v))||1)+'%'}}/><b>{fmt(g.v)}</b></>;
 return level==='ad'?<button className="rank-line" key={g.id} title={g.name+' · '+fmt(g.m.results)+' KQ · Chi '+fmt(g.m.spend)} onClick={()=>open(adKey(g.items[0]))}>{bar}</button>:<details key={g.id}><summary className="rank-line">{bar}</summary>{g.items.map(r=><button className="block" key={adKey(r)} onClick={()=>open(adKey(r))}>{r.name}</button>)}</details>
 })}
 </section><section><div className="pulse-tools"><b>{panel==="daily"?"Xu hướng theo ngày":"Phân bổ chi tiêu"}</b><Popup title="Kiểu biểu đồ" label="Tùy chỉnh"><select value={panel} onChange={e=>right(e.target.value)}><option value="daily">Xu hướng theo ngày</option><option value="shares">Phân bổ chi tiêu</option></select></Popup></div>
 {panel==='daily'?points.length?<><small style={{color:'#62dfc1'}}>● Chi tiêu · {list[0]?.currency}</small>　<small style={{color:'#8dbbff'}}>● Kết quả</small> · Hai thang riêng
 <svg viewBox="0 0 400 150" aria-label="Chi tiêu và kết quả theo ngày">{line('spend','#62dfc1')}{line('results','#8dbbff')}</svg>
 <div className="flex justify-between"><small>{points[0].date}</small><small>{points.at(-1)?.date}</small></div>
 <details><summary>Số liệu ngày</summary>{points.map(p=><p key={p.date}>{p.date} · {fmt(p.spend)} · {fmt(p.results)} KQ</p>)}</details></>:<p>Chưa có dữ liệu ngày.</p>:shares.map((g,i)=><div className="rank-line" key={i}><span>{g.name}</span><i style={{width:100*g.v/(total||1)+'%'}}/><b>{fmt(total?100*g.v/total:null)}%</b></div>)}
 </section></div></section>
}
