'use client';
import {QuickFilters} from './QuickFilters';
import {Panel,Rules} from './Panels';
import {groupRows} from '@/lib/report-tree';
import type {Day} from '@/lib/report-stats';
import {AdTable} from './AdTable';
import {useContext,useEffect,useState} from 'react';
import {DeliveryContext} from './LiveControls';
import {campaignsFor,campaignKey,grades,resolveRule,ruleId,testGroup,type Group,type Rule,type State} from '@/lib/campaign-advice';
import type {Row} from '@/lib/meta-report';
import {fmt} from '@/lib/report-stats';
import './ad-table.css';
async function call(action:string,body:object={}){
 const response=await fetch(action.startsWith('advice')?'/api/operations':'/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Không nhận được phản hồi.');
 return result;
}
const unique=(a:string[])=>[...new Set(a)];
type History={campaign_name:string;to_status:string;created_at:string;outcome:string;actor:string};
export function Recommendations({query,clearQuery,editing,edit,rows,names,period,locked,daily,report,uid}:{query:string;clearQuery:()=>void;editing:boolean;edit:(v:boolean)=>void;uid:string;daily:Day[];report:(id:string,account:string)=>void;rows:Row[];names:Record<string,string>;period:string;locked:boolean}){
 const control=useContext(DeliveryContext);
 const [rules,setRules]=useState<Record<string,Rule>>({}),[ready,setReady]=useState(false);
 const [msg,note]=useState(''),[busy,setBusy]=useState(false);
 const [account,pick]=useState(''),[goal,choose]=useState(''),[filter,show]=useState(''),[open,expand]=useState('');
 const [history,log]=useState<History[]>([]);
 useEffect(()=>{log([])},[control?.revision]);
 const all=campaignsFor(rows),accounts=unique(rows.map(r=>r.account));
 const adGroups=rows.flatMap(r=>campaignsFor([r])).map(g=>({...g,id:g.items[0].account+':'+g.items[0].id}));
 const [grade,rate]=useState('');
 const until=period.split(' → ')[1];
 const [product,sku]=useState('');
 const [range,setRange]=useState<Record<string,string>>({});
 const [delivery,setDelivery]=useState('');
 const disabled=busy||locked;
 useEffect(()=>{call('adviceRules').then(d=>{setRules(d.rules);setReady(true)}).catch(e=>note(e.message))},[]);
 const visible=all.filter(g=>(!account||g.items[0].account===account)&&[g.name,g.items[0].campaignId,...g.items.flatMap(r=>[r.name,r.id,r.set,r.setId])].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const assessed=visible.map(g=>{
 const id=campaignKey(g),a=g.items[0],state=a.delivery?{name:g.name,status:a.configured,effectiveStatus:a.delivery,canManage:false}:undefined;
  return {g,id,state,...testGroup(g,all,resolveRule(g,rules),state,until)};
 }).sort((a,b)=>(a.g.value??Infinity)-(b.g.value??Infinity));
 const filtered=assessed.filter(x=>(!goal||(x.g.objective||'Chưa xác định')===goal)&&(!filter||x.label===filter)&&(!delivery||x.state?.status===delivery)&&(!product||x.g.items.some(r=>r.product===product))&&Object.entries(range).every(([key,v])=>{
 const value=x.m[key.slice(1) as keyof typeof x.m];return !v||typeof value==='number'&&(key.startsWith('a')?value>=+v:value<=+v)
 }));
 const matches=filtered.filter(x=>!grade||grade===x.grade);
 const detail=assessed.find(x=>x.id===open);
 const sets=groupRows(rows,1);
 const [selected,select]=useState('');
 const campaigns=new Map(matches.map(x=>[x.id,x]));
 const bySet=new Map(sets.flatMap(g=>g.items.map(r=>[r.account+':'+r.id,g] as const)));
 const byAd=new Map(adGroups.map(g=>[g.id,g]));
 const cache=new Map<string,ReturnType<typeof testGroup>>();
 function advice(r:Row,level:number){
  const key=r.account+':'+r.id,c=campaigns.get(r.account+':'+r.campaignId)!;
  if(!level)return {grade:c.grade,tip:c.label,why:c.why,detail:()=>expand(c.id)};
  const group=level===1?bySet.get(key)!:byAd.get(key)!;
  if(!cache.has(group.id))cache.set(group.id,testGroup(group,level===1?sets:adGroups,resolveRule(group,rules),undefined,until));
  const result=cache.get(group.id)!;
  return {grade:result.grade,tip:result.label,why:result.why};
 }
  async function run(fn:()=>Promise<void>){
  setBusy(true);note('');
  try{await fn()}catch(e){note(e instanceof Error?e.message:'Kiểm tra kết nối.')}finally{setBusy(false)}
 }
 return <section className="space-y-3 advice">
 {msg&&<p role="status">{msg}</p>}
 {editing&&ready&&<Rules rows={rows} names={names} rules={rules} close={()=>edit(false)} save={async(k,r)=>{
 await call(r?'adviceSave':'adviceDelete',{ruleKey:k,rule:r});setRules(prev=>{const v={...prev};if(r)v[k]=r;else delete v[k];return v})
 }}/>}
 <div className="ratings">{grades.map((name,i)=>{
 const subset=filtered.filter(x=>x.grade===name),units=unique(subset.map(x=>x.g.currency));
 return <button key={name} className={'grade'+i} aria-pressed={grade===name} onClick={()=>rate(grade===name?'':name)}>{name}<strong>{subset.length}</strong>
 <small>{units.length===1&&units[0]&&subset.every(x=>x.g.spend!=null)?fmt(subset.reduce((s,x)=>s+x.g.spend!,0))+' '+units[0]:'—'}</small></button>
 })}</div>
  {ready&&<AdTable key={JSON.stringify([account,goal,delivery,filter,product,range,grade,query,period])}
 filters={<QuickFilters rows={rows} names={names} account={account} pick={id=>{pick(id);log([])}} goal={goal} choose={choose}
 delivery={delivery} status={setDelivery} action={filter} actions={['Giữ chạy','Cải thiện','Cân nhắc bật','Cân nhắc tắt','Theo dõi','Kiểm tra','Hiệu quả']} suggest={show}
 product={product} range={range} apply={(v,r)=>{sku(v);setRange(r)}} extra={!!(grade||query)}
 reset={()=>{pick('');choose('');sku('');show('');rate('');setRange({});setDelivery('');clearQuery();log([])}}/>}
 rows={matches.flatMap(x=>x.g.items)} advice={advice} uid={uid} video={false} old={new Map()} names={names} focused={selected} focus={select} decided={()=>undefined} save={()=>{}}/>}
 {detail&&<Panel title={detail.g.name} close={()=>expand('')}>
 <strong className={'grade'+grades.indexOf(detail.grade)}>{detail.grade} · {detail.label}</strong>
 <small>{names[detail.g.items[0].account]} · {detail.g.items[0].campaignId} · {period}</small><p>{detail.why}</p>
 <table><thead><tr><th>Chỉ số</th><th>Thực tế</th><th>Ngưỡng</th></tr></thead><tbody>
 {detail.checks.map(x=><tr key={x.title}><td>{x.title}</td><td>{fmt(x.value??null)}</td><td className={x.bad==null?'':x.bad?'grade2':'grade0'}>{x.lower?'≥':'≤'} {fmt(x.limit)}</td></tr>)}</tbody></table>
 <p>CTR {fmt(detail.m.ctr)}% · CPC {fmt(detail.m.cpc)} · CPM {fmt(detail.m.cpm)} · ROAS {fmt(detail.m.roas)}</p>
 {detail.checks.filter(x=>x.bad).map(x=><p key={x.title}>{x.title} · {x.title==='Tần suất'?'Đổi mẫu và kiểm tra đối tượng bị lặp.':x.title==='CPM'?'Kiểm tra vị trí phân phối và độ rộng đối tượng.':x.title==='ROAS'?'Đối soát giá trị đơn và doanh thu.':x.title==='Giá/KQ'?'So sánh tỷ lệ chuyển đổi từng nhóm.':'Thử phần mở đầu và lời kêu gọi mới.'}</p>)}
 <Trend rows={detail.g.items} daily={daily}/>
 <div className="pulse-tools"><button onClick={()=>{expand('');report(detail.g.items[0].campaignId,detail.g.items[0].account)}}>Xem báo cáo</button></div>
 {msg&&<p>{msg}</p>}
 {groupRows(detail.g.items,1).map(group=>{
 const result=testGroup(group,sets,resolveRule(group,rules),undefined,until);
 return <section key={group.id}><b>{group.name} · {result.grade}</b><p>{result.why}</p>
 {group.items.map(r=>{
 const one=adGroups.find(a=>a.id===r.account+':'+r.id)!;
 const result=testGroup(one,adGroups,resolveRule(one,rules),undefined,until);
 return <p key={r.id}><b>{r.name} · {r.objective}</b> · {fmt(r.results)} KQ · Giá {fmt(r.value)} · {result.grade} · {result.why}</p>
 })}</section>})}</Panel>}
 <div className="pulse-tools"><button disabled={disabled||(!account&&accounts.length!==1)} onClick={()=>run(async()=>log((await call('history',{accountId:account||accounts[0]})).history))}>Lịch sử bật/tắt của một tài khoản</button></div>
 {history.map((h,i)=><p key={i}>{new Date(h.created_at).toLocaleString('vi-VN')} · {h.campaign_name} · {h.to_status} · {h.outcome} · {h.actor}</p>)}
 </section>;
}
function Trend({rows,daily}:{rows:Row[];daily:Day[]}){
 const ids=new Set(rows.map(x=>x.account+':'+x.id)),series=daily.filter(x=>ids.has(x.account+':'+x.id));
 const values=unique(series.map(x=>x.date)).sort().map(date=>({date,items:series.filter(x=>x.date===date)})).map(({date,items})=>({date,spend:items.every(x=>x.spend!==null)?items.reduce((s,x)=>s+x.spend!,0):null}));
 const max=Math.max(1,...values.map(x=>x.spend||0));
 return values.length?<section>Chi tiêu theo ngày<div className="spendbars">{values.map(x=><i key={x.date} title={x.date+' · '+fmt(x.spend)} style={{height:100*(x.spend||0)/max+'%'}}/>)}</div></section>:null
}
