'use client';
import {Fragment,useEffect,useState} from 'react';
import {campaignsFor,campaignKey,defaults,ruleId,testGroup,type Group,type Rule,type State} from '@/lib/campaign-advice';
import type {Row} from '@/lib/meta-report';
import {fmt} from '@/lib/report-stats';

import './ad-table.css';

async function call(action:string,body:object={}){
 const response=await fetch(action.startsWith('advice')?'/api/operations':'/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Không nhận được phản hồi.');
 return result;
}
const fields:Record<keyof Rule,string>={price:'Giá/KQ tối đa',spend:'Chi tối thiểu',min:'Kết quả tối thiểu',margin:'Vượt giá để đề xuất tắt (%)',ctr:'CTR liên kết tối thiểu (%)',roas:'ROAS tối thiểu'};
const unique=(a:string[])=>[...new Set(a)];
type History={campaign_name:string;to_status:string;created_at:string;outcome:string;actor:string};
export function Recommendations({rows,names,period,locked}:{rows:Row[];names:Record<string,string>;period:string;locked:boolean}){
 const [rules,setRules]=useState<Record<string,Rule>>({}),[ready,setReady]=useState(false);
 const [states,setStates]=useState<Record<string,State>>({}),[time,stamp]=useState('');
 const [msg,note]=useState(''),[busy,setBusy]=useState(false),[query,search]=useState('');
 const [account,pick]=useState(''),[goal,choose]=useState(''),[filter,show]=useState(''),[open,expand]=useState('');
 const [history,log]=useState<History[]>([]);
 const all=campaignsFor(rows),accounts=unique(rows.map(r=>r.account));
 const options=unique(all.filter(g=>g.objective&&g.currency&&g.objective!=='Nhiều loại').map(ruleId));
 const adGroups=open?rows.flatMap(r=>campaignsFor([r])).map(g=>({...g,id:g.items[0].account+':'+g.items[0].id})):[];
 const selected=options.includes(goal)?goal:options[0];
 const rule=rules[selected]||defaults;
 const disabled=busy||locked;
 useEffect(()=>{call('adviceRules').then(d=>{setRules(d.rules);setReady(true)}).catch(e=>note(e.message))},[]);
 const visible=all.filter(g=>(!account||g.items[0].account===account)&&[g.name,g.items[0].campaignId,...g.items.map(r=>r.name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const assessed=visible.map(g=>{
  const id=campaignKey(g),state=states[id];
  return {g,id,state,...testGroup(g,all,rules[ruleId(g)]||defaults,state)};
 }).sort((a,b)=>(a.g.value??Infinity)-(b.g.value??Infinity));
 const matches=assessed.filter(x=>(!goal||ruleId(x.g)===goal)&&(!filter||(filter==='active'?x.state?.effectiveStatus==='ACTIVE':filter==='paused'?x.state?.status==='PAUSED':x.label===filter)));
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
   note('Meta đã xác nhận · '+action+' · '+live.name);
  });
 }
 return <section className="space-y-3 advice">
 <div className="pulse-tools">
 <select aria-label="Lọc tài khoản" value={account} onChange={e=>{pick(e.target.value);log([])}}><option value="">Mọi tài khoản đã tải</option>{accounts.map(id=><option key={id} value={id}>{names[id]||id}</option>)}</select>
 <select aria-label="Mục tiêu" value={goal} onChange={e=>choose(e.target.value)}><option value="">Mọi mục tiêu</option>{options.map(k=><option key={k} value={k}>{JSON.parse(k).join(' · ')}</option>)}</select>
 <input type="search" placeholder="Tìm chiến dịch, ID, bài" value={query} onChange={e=>search(e.target.value)}/>
 <button className="pulse-primary" disabled={disabled||!all.length} onClick={()=>run(refresh)}>{busy?'Đang xử lý…':'Kiểm tra trạng thái Meta'}</button>
 </div>
 <small>{time?'Trạng thái lúc '+time:'Bấm Kiểm tra trạng thái Meta để xem chiến dịch đang bật hoặc tạm dừng.'} · Đánh giá theo toàn bộ kỳ đã tải.</small>
 {msg&&<p role="status">{msg}</p>}
 {selected&&<details className="pulse-panel"><summary>Quy tắc riêng · {JSON.parse(selected).join(' · ')}</summary>
 <p>Chọn mục tiêu ở bộ lọc trên. Giá bằng 0 dùng trung vị của ít nhất hai chiến dịch khác cùng tài khoản và loại kết quả. CTR và ROAS bằng 0 sẽ bỏ qua hai điều kiện này.</p>
 <form key={selected+JSON.stringify(rule)} className="pulse-tools" onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const value=Object.fromEntries(Object.keys(fields).map(k=>[k,Number(f.get(k))])) as Rule;
  void run(async()=>{await call('adviceSave',{ruleKey:selected,rule:value});setRules(s=>({...s,[selected]:value}));note('Đã lưu quy tắc cho tài khoản đăng nhập của anh.')});
 }}>
 {(Object.keys(fields) as (keyof Rule)[]).map(k=><label key={k}>{fields[k]}<br/><input style={{width:132}} name={k} type="number" step={k==='min'?1:'any'} required min={k==='min'?1:0} defaultValue={rule[k]}/></label>)}
 <button disabled={disabled||!ready}>Lưu quy tắc</button></form></details>}
 <div className="pulse-tools">{['','active','Giữ chạy','Cân nhắc tắt','Cân nhắc bật','Cải thiện','Theo dõi','Kiểm tra','paused'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>show(f)}>{f==='active'?'Đang bật':f==='paused'?'Đã dừng':f||'Tất cả'}</button>)}</div>
 <div className="ad-grid"><div className="ad-scroll"><table><thead><tr>{['Chiến dịch','Trạng thái','Mục tiêu','Chi tiêu','Kết quả','Giá/KQ','Đánh giá','Thao tác'].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{ready&&matches.map(({g,state,id,label,why,m})=>{
 const first=g.items[0],can=state?.canManage&&['ACTIVE','PAUSED'].includes(state.status)&&state.status===state.effectiveStatus;
 return <Fragment key={id}><tr>
 <td><button className="ad-title" aria-expanded={open===id} title={g.name} onClick={()=>expand(open===id?'':id)}>{open===id?'▾':'▸'} {g.name}</button></td>
 <td>{!state?'Chưa kiểm tra':state.effectiveStatus==='ACTIVE'?'Đang bật':state.effectiveStatus==='PAUSED'?'Tạm dừng':state.effectiveStatus||'—'}</td>
 <td>{g.objective||'—'}</td><td>{fmt(g.spend)} {g.currency}</td><td>{fmt(g.results)}</td><td>{fmt(g.value)}</td><td className={label==='Cân nhắc tắt'?'ad-alert':''}>{label}</td>
 <td>{can?<button className="switch-camp" disabled={disabled} onClick={()=>toggle(g,state)}>{state.status==='ACTIVE'?'Tạm dừng':'Bật'}</button>:state&&!state.canManage?'Chỉ xem':'—'}</td></tr>
 {open===id&&<tr><td colSpan={8}><div className="camp-detail">
 <strong>{names[first.account]} · {first.account} / {first.campaignId}</strong><p>{why}</p>
 <p>Hiển thị {fmt(m.impressions)} · CTR liên kết {fmt(m.ctr)}% · CPC liên kết {fmt(m.cpc)} · CPM {fmt(m.cpm)} · ROAS {fmt(m.roas)}</p>
 {g.items.map(r=>{
 const one=adGroups.find(a=>a.id===r.account+':'+r.id)!;
 const result=testGroup(one,adGroups,rules[ruleId(one)]||defaults);
 return <p key={r.id}><b>{r.name} · {r.objective}</b> · {fmt(r.results)} KQ · Giá {fmt(r.value)} · {result.label} · {result.why}</p>
 })}
 </div></td></tr>}</Fragment>;
 })}</tbody></table></div></div>
 {!matches.length&&<p>Không có chiến dịch khớp bộ lọc.</p>}
 <div className="pulse-tools"><button disabled={disabled||(!account&&accounts.length!==1)} onClick={()=>run(async()=>log((await call('history',{accountId:account||accounts[0]})).history))}>Lịch sử bật/tắt của một tài khoản</button></div>
 {history.map((h,i)=><p key={i}>{new Date(h.created_at).toLocaleString('vi-VN')} · {h.campaign_name} · {h.to_status} · {h.outcome} · {h.actor}</p>)}
 </section>;
}
