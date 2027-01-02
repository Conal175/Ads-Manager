import {allocationMetrics,allocation,formatOf,objectiveOf} from '@/lib/report-media';
import {Panel,Popup} from './Panels';
import {useState,useEffect} from 'react';
import {adKey,rank,scores,fmt,type Metric,type Day} from '@/lib/report-stats';
import type {Row} from '@/lib/meta-report';
const unique=(xs:string[])=>[...new Set(xs.filter(Boolean))];
export function ReportCharts({rows,old,daily,open,names,uid,refreshMedia,locked}:{refreshMedia:()=>void;locked:boolean;uid:string;rows:Row[];old:Map<string,Row>;daily:Day[];open:(id:string)=>void;names:Record<string,string>}){
 const [mode,change]=useState('top'),[level,setLevel]=useState('ad'),[metric,setMetric]=useState<Metric>('value');
 const [limit,count]=useState(5),[min,threshold]=useState(3),[segment,choose]=useState(''),[account,pick]=useState(''),[sku,product]=useState(''),[format,media]=useState(''),[panel,right]=useState('daily');
 const storage='charts-v1:'+uid;
 const [loaded,ready]=useState(false);
 useEffect(()=>{try{const raw=localStorage.getItem(storage);if(raw){const v=JSON.parse(raw);change(v.mode);setLevel(v.level);setMetric(v.metric);count(v.limit);threshold(v.min);choose(v.segment);media(v.format);right(v.panel)}}catch{}ready(true)},[storage]);
 useEffect(()=>{if(loaded)try{preference(storage,JSON.stringify({mode,level,metric,limit,min,segment,format,panel}))}catch{}},[loaded,storage,mode,level,metric,limit,min,segment,format,panel]);
 const group=(r:Row)=>JSON.stringify([r.objective,r.currency,r.indicator]);
 const candidates=rows.filter(r=>r.objective&&r.objective!=='Nhiều loại'&&r.currency&&(!account||account===r.account)&&(!sku||sku===r.product)&&(mode==='video'?formatOf(r)==='Video':!format||(format==='video'?formatOf(r)==='Video':formatOf(r)==='Ảnh')));
 const options=unique(candidates.map(group)).sort((a,b)=>candidates.filter(r=>group(r)===b&&r.results).length-candidates.filter(r=>group(r)===a&&r.results).length);
 const selected=options.includes(segment)?segment:options[0];
 const list=candidates.filter(r=>group(r)===selected);
 const best=rank(list,level,metric,min,old,mode).slice(0,limit);
 const ids=new Set(list.map(adKey));
 const days=new Map<string,Day[]>();
 for(const d of daily)if(ids.has(adKey(d)))days.set(d.date,[...(days.get(d.date)||[]),d]);
 const points=[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,ds])=>{
  const total=(k:'spend'|'results')=>ds.every(d=>d[k]!=null)?ds.reduce((s,d)=>s+d[k]!,0):null;
  const known=ds.filter(d=>d.results!=null);
  const unique=['Tiếp cận','Ghi nhớ ước tính'].includes(list[0]?.objective);
  return {date,spend:total('spend'),results:!known.length||(unique&&ds.length>1)?null:known.reduce((n,d)=>n+d.results!,0)};
 });
 const shares=unique(list.map(x=>x.campaignId)).map(id=>{const ads=list.filter(r=>r.campaignId===id);return {name:ads[0].campaign,v:ads.reduce((s,a)=>s+(a.spend||0),0)}}).sort((a,b)=>b.v-a.v);
 const total=shares.reduce((s,r)=>s+r.v,0);
 const low=mode!=='drop'&&['value','messCost','regCost','buyCost','cpc'].includes(metric);
 const suffix=mode==='drop'?'%':low?' '+list[0]?.currency:['ctr','cr','hook','retention'].includes(metric)?'%':'';
  return <section className="report-viz">
 <div className="pulse-tools"><strong>{selected?JSON.parse(selected).slice(0,2).join(" · "):"Hiệu quả quảng cáo"}</strong><Popup title="Tùy chỉnh biểu đồ">
 <select aria-label="Mục tiêu và tiền tệ" value={selected||''} onChange={e=>choose(e.target.value)}>{options.map(v=><option key={v} value={v}>{JSON.parse(v).slice(0,2).filter(Boolean).join(' · ')}</option>)}</select>
 <small>≥ {min} kết quả · {list.length} bài</small><div className="pulse-tools">
 <select value={account} onChange={e=>pick(e.target.value)}><option value="">Mọi tài khoản</option>{unique(rows.map(r=>r.account)).map(x=><option key={x} value={x}>{names[x]||x}</option>)}</select>
 <select value={sku} onChange={e=>product(e.target.value)}><option value="">Mọi sản phẩm</option>{unique(rows.map(r=>r.product)).map(x=><option key={x}>{x}</option>)}</select>
 <select disabled={mode==='video'} value={format} onChange={e=>media(e.target.value)}><option value="">Mọi định dạng</option><option value="video">Video</option><option value="img">Ảnh</option></select>
 <label>Tối thiểu <input style={{width:76}} type="number" min={0} value={min} onChange={e=>threshold(Math.max(0,Number(e.target.value)))}/> kết quả</label></div>

 <select value={mode} onChange={e=>{change(e.target.value);setLevel('ad');media('')}}><option value="top">TOP hiệu quả</option><option value="video">TOP bài video</option><option value="drop">Giá/KQ tăng (%)</option></select>
 <select value={level} onChange={e=>setLevel(e.target.value)}><option value="ad">Quảng cáo</option><option value="campaign">Chiến dịch</option><option value="set">Nhóm</option></select>
 <select value={limit} onChange={e=>count(+e.target.value)}>{[5,10,20].map(n=><option key={n} value={n}>Top {n}</option>)}</select>
 {mode!=='drop'&&<select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>{Object.entries(scores).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>}</Popup></div><div className="viz-panels"><section><strong>{mode==="drop"?"Giá/KQ tăng":"Top "+limit+" · "+scores[metric]}</strong>
 <small className="chart-note">{low?"Thấp hơn tốt hơn":mode==="drop"?"Mức tăng so với kỳ trước":"Cao nhất trước"} · Tối thiểu {min} kết quả</small>
 {!best.length&&<p>{mode==='drop'&&!old.size?'Chọn So kỳ trước rồi lấy dữ liệu.':'Chưa đủ số liệu với ngưỡng '+min+' kết quả.'}</p>}
 {best.map((g,i)=>{
 const bar=<><span>{i+1}. {g.name}<small>{fmt(g.m.results)} KQ · {level==='ad'?g.items[0].campaign:fmt(g.m.spend)+' '+list[0].currency}</small></span><em><i style={{width:100*g.v/(Math.max(...best.map(x=>x.v))||1)+'%'}}/></em><b>{fmt(g.v)}{suffix}</b></>;
 return level==='ad'?<button className="rank-line ranked" key={g.id} title={g.name+' · '+fmt(g.m.results)+' KQ · Chi '+fmt(g.m.spend)} onClick={()=>open(adKey(g.items[0]))}>{bar}</button>:<details key={g.id}><summary className="rank-line ranked">{bar}</summary>{g.items.map(r=><button className="block" key={adKey(r)} onClick={()=>open(adKey(r))}>{r.name}</button>)}</details>
 })}
 </section><section><div className="pulse-tools"><b>{panel==="daily"?"Xu hướng theo ngày":"Phân bổ chi tiêu"}</b><Popup title="Kiểu biểu đồ" label="Tùy chỉnh"><select value={panel} onChange={e=>right(e.target.value)}><option value="daily">Xu hướng theo ngày</option><option value="shares">Phân bổ chi tiêu</option></select></Popup></div>
 {panel==='daily'?<Trend key={selected} points={points} currency={list[0]?.currency} goal={list[0]?.objective}/>:shares.map((g,i)=><div className="rank-line ranked" key={i}><span>{g.name}</span><i style={{width:100*g.v/(total||1)+'%'}}/><b>{fmt(total?100*g.v/total:null)}%</b></div>)}
 </section></div><Spend rows={rows} open={open} refresh={refreshMedia} locked={locked}/></section>
}

type Point={date:string;spend:number|null;results:number|null};
const shortDate=(v:string)=>v.slice(5).split('-').reverse().join('/');
function Trend({points,currency,goal}:{points:Point[];currency:string;goal:string}){
 const [metric,pick]=useState<'spend'|'results'>('spend'),[hover,select]=useState(-1);
 const current=points[hover]||points.at(-1);
 const values=points.map(p=>p[metric]).filter((n):n is number=>n!=null);
 const high=Math.max(1,...values),color=metric==='spend'?'#5edcc1':'#92baff';
 const x=(i:number)=>points.length===1?275:76+i*404/(points.length-1),y=(v:number)=>133-v/high*112;
 return <>
 <div className="trend-switch"><button aria-pressed={metric==='spend'} onClick={()=>pick('spend')}>Chi tiêu</button><button aria-pressed={metric==='results'} onClick={()=>pick('results')}>{goal||'Kết quả'}</button></div>
 {current&&<p className="chart-note">{shortDate(current.date)} · <b>{fmt(current.spend)} {currency}</b> · {fmt(current.results)} {goal}</p>}
 {!values.length?<p>Chưa có số liệu ngày cho chỉ số này.</p>:<svg viewBox="0 0 510 165" role="img" aria-label={'Theo ngày · '+(metric==='spend'?currency:goal)} onPointerLeave={()=>select(-1)}>
 {[0,.5,1].map(n=><g key={n}><line x1="76" x2="480" y1={y(n*high)} y2={y(n*high)} stroke="#35465a" strokeDasharray="4 4"/><text x="69" textAnchor="end" y={y(n*high)+4} fill="#aebed2" fontSize="11">{fmt(n*high)}</text></g>)}
 {points.map((p,i)=>{
 const v=p[metric],prev=points[i-1]?.[metric];
 return <g key={p.date}>
 {v!=null&&prev!=null&&Date.parse(p.date)-Date.parse(points[i-1].date)===86400000&&<line x1={x(i-1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke={color} strokeWidth="2.5"/>}
 {v!=null&&<circle cx={x(i)} cy={y(v)} r={hover===i?5:points.length>45?1:3.5} fill={color}/>}
 {(i===points.length-1||i%Math.ceil(points.length/6)===0&&(points.length-1-i)*404/Math.max(1,points.length-1)>43)&&<text fill="#b5c7dc" fontSize="11" textAnchor="middle" x={x(i)} y="155">{shortDate(p.date)}</text>}
 </g>})}
 {points.map((p,i)=>{const w=points.length===1?404:404/(points.length-1);return <rect key={p.date} x={x(i)-w/2} y="12" width={w} height="130" fill="transparent" onPointerMove={()=>select(i)} onPointerDown={()=>select(i)}/>})}
 </svg>}
 <details><summary>Số liệu ngày</summary>{points.map(p=><p key={p.date}>{p.date} · {fmt(p.spend)} {currency} · {fmt(p.results)} KQ</p>)}</details>
 </>
}
const palette=['#58dbc3','#83acff','#f7bc68','#b39af8','#f18eaa','#67c2e8','#98d37e','#ed9975'];
function Spend({rows,open,refresh,locked}:{rows:Row[];open:(id:string)=>void;refresh:()=>void;locked:boolean}){
 const [selected,show]=useState('');
 const units=unique(rows.map(r=>r.currency)),[picked,choose]=useState(''),currency=units.includes(picked)?picked:units[0];
 const list=rows.filter(r=>r.currency&&r.currency===currency);
 const goals=allocation(list,objectiveOf),formats=allocation(list,formatOf);
 const metrics=new Map(goals.parts.map(p=>[p.label,allocationMetrics(list,p.label)]));
 const allMetrics=[...metrics.values()].flat();
 return <div className="spend-card">
 <div className="pulse-tools"><strong>Phân bổ chi tiêu</strong><b>{fmt(goals.total)} {currency}</b>
 {units.length>1&&<select aria-label="Tiền tệ phân bổ" value={currency} onChange={e=>choose(e.target.value)}>{units.map(u=><option key={u}>{u}</option>)}</select>}
 <small>Toàn bộ bảng · {list.length} quảng cáo</small><button disabled={locked} title="Kiểm tra các bài thiếu định dạng hoặc ảnh thu nhỏ trong các tài khoản đã tải" onClick={refresh}>Nhận diện lại nội dung</button></div>
 {goals.missing>0&&<small>{goals.missing} bài thiếu chi tiêu.</small>}
 {rows.some(r=>!r.currency)&&<small>Đã loại các bài thiếu tiền tệ.</small>}
 {!goals.total?<p>Chưa có chi tiêu để phân bổ.</p>:<div className="split-spend">{[goals,formats].map(({parts},index)=><div key={index}>
 <b>{index?'Định dạng nội dung':'Mục tiêu tối ưu'}</b>
 <div className="spend-track">{parts.map((p,i)=><i key={p.label} title={p.label+' · '+fmt(p.percent)+'%'} style={{background:p.label==='Chưa rõ'?'#8192a9':palette[i%palette.length],width:p.percent+'%'}}/>)}</div>
 {index===0?<div className="goal-scroll"><table className="goal-summary">
 <thead><tr><th>Mục tiêu</th><th>Chi tiêu ({currency})</th><th>Tỷ trọng</th><th>Kết quả</th><th>Giá/KQ ({currency})</th></tr></thead>
 <tbody>{parts.map((p,i)=>{
 if(!p.value)return null;
 const values=metrics.get(p.label)!;
 const info=(g:typeof values[number])=>[g.name,fmt(g.spend)+' '+currency,g.hint,g.indicator].filter(Boolean).join(' · ');
 return <tr key={p.label}>
 <th scope="row"><i style={{background:p.label==='Chưa rõ'?'#8192a9':palette[i%palette.length]}}/>{p.label}</th>
 <td>{fmt(p.value)}</td><td>{fmt(p.percent)}%</td>
 <td>{values.map(g=><div className="event-metric" key={g.key} title={info(g)}><span>{g.name}</span> {g.needsPeriod?'Cần số liệu Meta':fmt(g.results)}{g.partial?'*':''}</div>)}</td>
 <td>{values.map(g=><div className="event-metric" key={g.key} title={info(g)}>{fmt(g.cost)}{g.partial&&g.cost!=null?'*':''}</div>)}</td></tr>
 })}</tbody></table>
 {allMetrics.some(g=>g.combined)&&<small className="block">Tiếp cận cộng theo chiến dịch, có thể trùng người.</small>}
 {allMetrics.some(g=>g.partial)&&<small className="block">* Giá tạm tính theo kết quả đã ghi nhận. Một số ngày hoặc bài thiếu số liệu.</small>}
 </div>:parts.map((p,i)=><div className="spend-item" key={p.label}><i style={{background:p.label==='Chưa rõ'?'#8192a9':palette[i%palette.length]}}/><button className="media-filter" onClick={()=>show(p.label)}>{p.label} ↗</button><span>{fmt(p.value)} {currency}</span><b>{fmt(p.percent)}%</b></div>)}
 </div>)}</div>}
 {selected&&<Panel title={'Định dạng · '+selected} close={()=>show('')}>
 {list.filter(r=>formatOf(r)===selected).map(r=><section key={adKey(r)}><button onClick={()=>{show('');open(adKey(r))}}>{r.name||r.id} ↗</button>
 <p>{r.campaign} · {fmt(r.spend)} {currency}</p>
 <small>{r.mediaType?'Creative Meta':r.videoId?'ID video':formatOf(r)==='Video'?'Lượt xem video':'Thiếu dữ liệu Creative'} · ID {r.id}</small></section>)}
 </Panel>}
 </div>
}

import {preference} from "@/lib/report-device";
