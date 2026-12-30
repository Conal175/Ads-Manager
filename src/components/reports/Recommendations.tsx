'use client';
import {Ranges,Panel,Rules,Popup} from './Panels';
import {groupRows} from '@/lib/report-tree';
import type {Day} from '@/lib/report-stats';
import {AdTable} from './AdTable';
import {useEffect,useState} from 'react';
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
export function Recommendations({rows,names,period,locked,daily,report,manage,uid,onStatus}:{onStatus?:(account:string,id:string,status:string,delivery:string)=>void;uid:string;manage:string[];daily:Day[];report:(id:string,account:string)=>void;rows:Row[];names:Record<string,string>;period:string;locked:boolean}){
 const [rules,setRules]=useState<Record<string,Rule>>({}),[ready,setReady]=useState(false);
 const [states,setStates]=useState<Record<string,State>>({}),[time,stamp]=useState('');
 const [msg,note]=useState(''),[busy,setBusy]=useState(false),[query,search]=useState('');
 const [account,pick]=useState(''),[goal,choose]=useState(''),[filter,show]=useState(''),[open,expand]=useState('');
 const [history,log]=useState<History[]>([]);
 const all=campaignsFor(rows),accounts=unique(rows.map(r=>r.account));
 const options=unique(all.filter(g=>g.objective&&g.currency&&g.objective!=='Nhiều loại').map(ruleId));
 const adGroups=rows.flatMap(r=>campaignsFor([r])).map(g=>({...g,id:g.items[0].account+':'+g.items[0].id}));
 const [editing,edit]=useState(false),[grade,rate]=useState('');
 const until=period.split(' → ')[1];
 const [product,sku]=useState('');
 const [range,setRange]=useState<Record<string,string>>({});
 const [delivery,setDelivery]=useState('');

 const disabled=busy||locked;
 useEffect(()=>{call('adviceRules').then(d=>{setRules(d.rules);setReady(true)}).catch(e=>note(e.message))},[]);
 const visible=all.filter(g=>(!account||g.items[0].account===account)&&[g.name,g.items[0].campaignId,...g.items.map(r=>r.name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const assessed=visible.map(g=>{
  const id=campaignKey(g),a=g.items[0],state=states[id]||(!time&&a.delivery?{name:g.name,status:a.configured,effectiveStatus:a.delivery,canManage:manage.includes(a.account)}:undefined);
  return {g,id,state,...testGroup(g,all,resolveRule(g,rules),state,until)};
 }).sort((a,b)=>(a.g.value??Infinity)-(b.g.value??Infinity));
 const filtered=assessed.filter(x=>(!goal||ruleId(x.g)===goal)&&(!filter||x.label===filter)&&(!delivery||x.state?.effectiveStatus===delivery)&&(!product||x.g.items.some(r=>r.product===product))&&Object.entries(range).every(([key,v])=>{
 const value=x.m[key.slice(1) as keyof typeof x.m];return !v||typeof value==='number'&&(key.startsWith('a')?value>=+v:value<=+v)
 }));
 const matches=filtered.filter(x=>!grade||grade===x.grade);
 const detail=assessed.find(x=>x.id===open);
 const sets=groupRows(rows,1);
 const [selected,select]=useState(''),[paused,markPaused]=useState(new Set<string>());
 const campaigns=new Map(matches.map(x=>[x.id,x]));
 const bySet=new Map(sets.flatMap(g=>g.items.map(r=>[r.account+':'+r.id,g] as const)));
 const byAd=new Map(adGroups.map(g=>[g.id,g]));
 const cache=new Map<string,ReturnType<typeof testGroup>>();
 const statusLabel=(status?:string)=>({ACTIVE:'Đang bật',PAUSED:'Tạm dừng',CAMPAIGN_PAUSED:'Dừng theo camp',ADSET_PAUSED:'Dừng theo nhóm'} as Record<string,string>)[status||'']||status||'Chưa kiểm tra';
 async function pause(r:Row){
  if(!window.confirm('Tạm dừng riêng quảng cáo trên Meta?\n'+r.name+' · ID '+r.id+'\n'+r.campaign+' / '+r.set+'\nTK '+r.account+'\nCác bài khác và nhóm giữ nguyên trạng thái.'))return;
  await run(async()=>{
   await call('pauseAd',{accountId:r.account,campaignId:r.campaignId,setId:r.setId,adId:r.id,status:'PAUSED',expectedStatus:'ACTIVE'});
   markPaused(prev=>new Set([...prev,r.account+':'+r.id]));log([]);note('Meta đã xác nhận tạm dừng bài '+r.name);
  })
 }
 function advice(r:Row,level:number){
  const key=r.account+':'+r.id,c=campaigns.get(r.account+':'+r.campaignId)!;
  const state=c.state,can=state?.canManage;
  if(!level)return {grade:c.grade,tip:c.label,delivery:statusLabel(state?.effectiveStatus),detail:()=>expand(c.id),
   control:<>{can&&state.status===state.effectiveStatus&&['PAUSED','ACTIVE'].includes(state.status)&&<button className="switch-camp" disabled={disabled} onClick={()=>toggle(c.g,state)}>{state.status==='ACTIVE'?'Tạm dừng':'Bật'}</button>} <button title="Phân tích chiến dịch" onClick={()=>expand(c.id)}>↗</button></>};
  const group=level===1?bySet.get(key)!:byAd.get(key)!;
  if(!cache.has(group.id))cache.set(group.id,testGroup(group,level===1?sets:adGroups,resolveRule(group,rules),undefined,until));
  const result=cache.get(group.id)!;
  const stopped=paused.has(key)||r.adStatus==='PAUSED';
  const delivery=level===2&&stopped?'PAUSED':state?.status==='PAUSED'?'CAMPAIGN_PAUSED':level===1?r.setDelivery:r.adDelivery;
  const eligible=can&&r.setId&&!stopped&&(!r.adStatus||r.adStatus==='ACTIVE');
  return {grade:result.grade,tip:result.label,delivery:statusLabel(delivery),control:level===1?<button onClick={()=>expand(c.id)}>Phân tích</button>:eligible?<button className="switch-camp" disabled={disabled} onClick={()=>pause(r)}>Tắt bài</button>:stopped?'Đã tắt':can?'—':time?'Chỉ xem':'Cần kiểm tra'};
 }

  async function run(fn:()=>Promise<void>){
  setBusy(true);note('');
  try{await fn()}catch(e){note(e instanceof Error?e.message:'Kiểm tra kết nối.')}finally{setBusy(false)}
 }
 async function refresh(){
  const next:Record<string,State>={};setStates({});stamp('');
  let missing=0;
  for(const accountId of accounts){
   const ids=unique(all.filter(g=>g.items[0].account===accountId).map(g=>g.items[0].campaignId));
   for(let i=0;i<ids.length;i+=100){
    const batch=ids.slice(i,i+100);
    try{
     const data=await call('campaignStates',{accountId,ids:batch});
     for(const c of data.campaigns)next[accountId+':'+c.id]={...c,canManage:data.canManage};
    }catch{ /* leave inaccessible campaigns disabled */ }
    missing+=batch.filter(id=>!next[accountId+':'+id]).length;
   }
  }
  setStates(next);stamp(new Date().toLocaleTimeString('vi-VN'));
  if(missing)note('Chưa xác minh được '+missing+' chiến dịch. Kiểm tra quyền Meta.');
 }
 async function toggle(g:Group,state:State){
  const {account:accountId,campaignId}=g.items[0],id=campaignKey(g);
  const status=state.status==='ACTIVE'?'PAUSED':'ACTIVE';
  const action=status==='ACTIVE'?'Bật chiến dịch':'Tạm dừng chiến dịch';
  if(!window.confirm([action+' trên Meta?',state.name,'ID '+campaignId,'TK '+(names[accountId]||accountId),'Dữ liệu '+period,status==='ACTIVE'?'Có thể phát sinh chi phí theo ngân sách hiện tại. Nhóm và bài giữ nguyên trạng thái.':'Việc phân phối của cả chiến dịch sẽ dừng.'].join('\n')))return;
  await run(async()=>{
   setStates(s=>{const next={...s};delete next[id];return next});
   log([]);
   await call('setStatus',{accountId,campaignId,status,expectedStatus:state.status});
   const d=await call('campaignStates',{accountId,ids:[campaignId]});
   const live=d.campaigns.find((v:{id:string})=>v.id===campaignId);
   if(!live||live.status!==status)throw Error('Chưa xác minh được thay đổi. Làm mới trạng thái trước khi thử lại.');
   setStates(s=>({...s,[id]:{...live,canManage:d.canManage}}));
   onStatus?.(accountId,campaignId,live.status,live.effectiveStatus);
   note('Meta đã xác nhận · '+action+' · '+live.name);
  });
 }
 return <section className="space-y-3 advice">
 <div className="pulse-tools">
 <input type="search" placeholder="Tìm chiến dịch, ID, bài" value={query} onChange={e=>search(e.target.value)}/>
 <Popup title="Lọc chiến dịch" label="Bộ lọc">
  <select aria-label="Lọc tài khoản" value={account} onChange={e=>{pick(e.target.value);log([])}}><option value="">Mọi tài khoản đã tải</option>{accounts.map(id=><option key={id} value={id}>{names[id]||id}</option>)}</select> <select aria-label="Mục tiêu" value={goal} onChange={e=>choose(e.target.value)}><option value="">Mọi mục tiêu</option>{options.map(k=><option key={k} value={k}>{JSON.parse(k).join(' · ')}</option>)}</select>
 <select value={product} onChange={e=>sku(e.target.value)}><option value="">Mọi sản phẩm</option>{unique(rows.map(r=>r.product)).filter(Boolean).map(p=><option key={p}>{p}</option>)}</select>
 <select value={delivery} onChange={e=>setDelivery(e.target.value)}><option value="">Mọi trạng thái</option><option value="ACTIVE">Đang bật</option><option value="PAUSED">Tạm dừng</option></select>
 <select value={filter} onChange={e=>show(e.target.value)}><option value="">Mọi đề xuất</option>{unique(assessed.map(x=>x.label)).map(x=><option key={x}>{x}</option>)}</select>
 <Ranges values={range} change={setRange}/>
 <button onClick={()=>{localStorage.setItem('advice-filter:'+uid,JSON.stringify({account,goal,filter,delivery,range,product}));note('Đã lưu bộ lọc.')}}>Lưu bộ lọc</button>
 <button onClick={()=>{const raw=localStorage.getItem('advice-filter:'+uid);if(raw){const v=JSON.parse(raw);pick(accounts.includes(v.account)?v.account:'');choose(options.includes(v.goal)?v.goal:'');show(v.filter);setDelivery(v.delivery);setRange(v.range);sku(v.product);log([])}}}>Dùng bộ đã lưu</button>
 <button onClick={()=>{pick('');choose('');sku('');show('');rate('');setRange({});setDelivery('');search('');log([])}}>Xóa lọc</button></Popup>
 <button disabled={!ready} onClick={()=>edit(true)}>Quản lý quy tắc</button>
  <button className="pulse-primary" disabled={disabled||!all.length} onClick={()=>run(refresh)}>{busy?'Đang xử lý…':'Kiểm tra trạng thái Meta'}</button>
 </div>
 <small>{time?'Trạng thái lúc '+time:'Trạng thái theo lần đồng bộ gần nhất. Kiểm tra Meta để cập nhật.'} · Đánh giá theo toàn bộ kỳ đã tải.</small>
 {msg&&<p role="status">{msg}</p>}
 {editing&&<Rules rows={rows} names={names} rules={rules} close={()=>edit(false)} save={async(k,r)=>{
 await call(r?'adviceSave':'adviceDelete',{ruleKey:k,rule:r});setRules(prev=>{const v={...prev};if(r)v[k]=r;else delete v[k];return v})
 }}/>}
 {(account||goal||product||delivery||filter||grade||Object.values(range).some(Boolean))&&<div className="pulse-tools"><small>{[names[account],goal&&JSON.parse(goal)[0],product,delivery,filter,grade,...Object.entries(range).filter(x=>x[1]).map(([k,v])=>k.slice(1)+(k[0]==='a'?' ≥ ':' ≤ ')+v)].filter(Boolean).join(' · ')}</small><button onClick={()=>{pick('');log([]);choose('');sku('');show('');rate('');setRange({});setDelivery('')}}>Xóa lọc</button></div>}
 <div className="ratings">{grades.map((name,i)=>{
 const subset=filtered.filter(x=>x.grade===name),units=unique(subset.map(x=>x.g.currency));
 return <button key={name} className={'grade'+i} aria-pressed={grade===name} onClick={()=>rate(grade===name?'':name)}>{name}<strong>{subset.length}</strong>
 <small>{units.length===1&&units[0]&&subset.every(x=>x.g.spend!=null)?fmt(subset.reduce((s,x)=>s+x.g.spend!,0))+' '+units[0]:'—'}</small></button>
 })}</div>
 {ready&&matches.length>0&&<AdTable rows={matches.flatMap(x=>x.g.items)} advice={advice} uid={uid} video={false} old={new Map()} names={names} focused={selected} focus={select} decided={()=>undefined} save={()=>{}}/>}
 {detail&&<Panel title={detail.g.name} close={()=>expand('')}>
 <strong className={'grade'+grades.indexOf(detail.grade)}>{detail.grade} · {detail.label}</strong>
 <small>{names[detail.g.items[0].account]} · {detail.g.items[0].campaignId} · {period}</small><p>{detail.why}</p>
 <table><thead><tr><th>Chỉ số</th><th>Thực tế</th><th>Ngưỡng</th></tr></thead><tbody>
 {detail.checks.map(x=><tr key={x.title}><td>{x.title}</td><td>{fmt(x.value??null)}</td><td className={x.bad==null?'':x.bad?'grade2':'grade0'}>{x.lower?'≥':'≤'} {fmt(x.limit)}</td></tr>)}</tbody></table>
 <p>CTR {fmt(detail.m.ctr)}% · CPC {fmt(detail.m.cpc)} · CPM {fmt(detail.m.cpm)} · ROAS {fmt(detail.m.roas)}</p>
 {detail.checks.filter(x=>x.bad).map(x=><p key={x.title}>{x.title} · {x.title==='Tần suất'?'Đổi mẫu và kiểm tra đối tượng bị lặp.':x.title==='CPM'?'Kiểm tra vị trí phân phối và độ rộng đối tượng.':x.title==='ROAS'?'Đối soát giá trị đơn và doanh thu.':x.title==='Giá/KQ'?'So sánh tỷ lệ chuyển đổi từng nhóm.':'Thử phần mở đầu và lời kêu gọi mới.'}</p>)}
 <Trend rows={detail.g.items} daily={daily}/>
 <div className="pulse-tools"><button onClick={()=>{expand('');report(detail.g.items[0].campaignId,detail.g.items[0].account)}}>Xem báo cáo</button>
 {detail.state?.canManage&&detail.state.status===detail.state.effectiveStatus&&['ACTIVE','PAUSED'].includes(detail.state.status)&&<button disabled={disabled} onClick={()=>toggle(detail.g,detail.state!)}>{detail.state.status==='ACTIVE'?'Tạm dừng':'Bật'}</button>}</div>
 {msg&&<p>{msg}</p>}
 {groupRows(detail.g.items,1).map(group=>{
 const result=testGroup(group,sets,resolveRule(group,rules),undefined,until);
 return <section key={group.id}><b>{group.name} · {result.grade}</b><p>{result.why}</p>
 {group.items.map(r=>{
 const one=adGroups.find(a=>a.id===r.account+':'+r.id)!;
 const result=testGroup(one,adGroups,resolveRule(one,rules),undefined,until);
 return <p key={r.id}><b>{r.name} · {r.objective}</b> · {fmt(r.results)} KQ · Giá {fmt(r.value)} · {result.grade} · {result.why}</p>
 })}</section>})}</Panel>}
  {!matches.length&&<p>Không có chiến dịch khớp bộ lọc.</p>}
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
