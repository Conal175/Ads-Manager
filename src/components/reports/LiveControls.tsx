'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import type {Row} from '@/lib/meta-report';
import {applyStates,keyOf,levels,target,type States,type Target} from '@/lib/live-delivery';
import {Panel} from './Panels';

type Result={states?:States;error?:string;saved?:boolean;canEdit?:boolean};
async function request(body:object):Promise<Result>{
 try{
  const response=await fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  return response.ok?data:{...data,...(response.status===403?{canEdit:false}:{}),error:data.error||'Không xác minh được trạng thái'};
 }catch{return {error:'Lỗi kết nối, cần kiểm tra lại trạng thái.'}}
}
function merge(prev:States,next:States){
 const copy={...prev};
 for(const [id,v] of Object.entries(next))if(!copy[id]||copy[id].at<=v.at)copy[id]=v;
 return copy;
}
type Part={deliveryStates?:States;canManage?:boolean;started?:string;loaded:{account:string;time:string}[]};
export function useDelivery(rows:Row[],parts:Part[],visible:boolean,locked:boolean,uid:string){
 const [live,setLive]=useState<States>({}),[grants,grant]=useState<Record<string,boolean>>({});
 const [notice,note]=useState(''),[time,stamp]=useState(0),[refreshing,setRefreshing]=useState(false);
 const [pending,confirm]=useState<{items:Target[];status:string}|null>(null);
 const [progress,report]=useState(''),[errors,fail]=useState<{item:Target;message:string;status:string}[]>([]);
 const running=useRef(false),writing=useRef(false),[saving,setSaving]=useState(false);
 const last=useRef({key:'',at:0}),[revision,bump]=useState(0);
 const signature=JSON.stringify(parts.map(p=>[p.started,p.loaded]));
 const access:Record<string,boolean>={};
 let states:States={};
 for(const p of parts){
  for(const v of p.loaded)access[v.account]=grants[v.account]??!!p.canManage;
  states=merge(states,p.deliveryStates||{});
 }
 states=merge(states,live);
 const observed=new Map(parts.flatMap(p=>p.loaded.map(v=>[v.account,Date.parse(p.started||v.time)] as const)));
 for(const r of rows){
  const at=observed.get(r.account)||0;
  [r.configured,r.setStatus,r.adStatus].forEach((status,level)=>{
   const key=keyOf(r.account,level,[r.campaignId,r.setId,r.id][level]);
   if(status&&at>(states[key]?.at||0))states[key]={status,effective:[r.delivery,r.setDelivery,r.adDelivery][level],at};
  });
 }
 const lines=rows.map(r=>applyStates(r,states));
 const active=useRef(visible);active.current=visible;
 const current=useRef(signature);current.current=signature;
 async function refresh(force=false,only?:Target[]){
  if(!rows.length||!active.current||document.hidden||running.current||writing.current||locked&&!only)return;
  if(!force&&last.current.key===signature&&Date.now()-last.current.at<300000)return;
  running.current=true;setRefreshing(true);
  const wanted=only?new Set(only.map(x=>x.key)):null;
  const accounts=new Map<string,string[]>();
  for(const r of rows){
   if(wanted&&![0,1,2].some(level=>wanted.has(target(r,level).key)))continue;
   if(!accounts.has(r.account))accounts.set(r.account,[]);
   accounts.get(r.account)!.push(r.id);
  }
  let missing=0,ok=0,cacheError=false;
  try{
   for(const [accountId,ids] of accounts){
    for(let i=0;i<ids.length;i+=100){
     if(!active.current||document.hidden||signature!==current.current||writing.current)return;
     const batch=ids.slice(i,i+100);
     const result=await request({action:'deliveryBatch',accountId,ids:batch});
     if(result.canEdit!=null)grant(prev=>({...prev,[accountId]:!!result.canEdit}));
     if(!result.states){missing+=ids.length-i;break}
     if(result.saved===false)cacheError=true;
     const incoming=result.states;
     setLive(prev=>merge(prev,incoming));
     const count=batch.filter(id=>incoming[keyOf(accountId,2,id)]).length;
     missing+=batch.length-count;ok+=count;
    }
   }
   if(!only){
    last.current={key:signature,at:Date.now()};
    if(ok)stamp(Date.now());
    note(missing?'Chưa xác minh '+missing+' bài. Đang giữ trạng thái gần nhất.':cacheError?'Chưa lưu được trạng thái mới.':'');
   }else if(missing)note('Một số trạng thái liên quan chưa cập nhật.');
  }finally{running.current=false;setRefreshing(false)}
 }
 useEffect(()=>{if(uid&&Object.keys(live).length)void patchDelivery(uid,live).catch(()=>{})},[live,uid]);
 useEffect(()=>{confirm(null);fail([]);report('')},[signature,visible]);
 const allowed=(x:Target)=>!!access[x.accountId]&&!!x.id&&['ACTIVE','PAUSED'].includes(x.expectedStatus);
 async function prepare(items:Target[],status:string){
  const targets=items.filter(x=>allowed(x)&&x.expectedStatus!==status);
  if(!targets.length||saving||locked||writing.current)return;
  writing.current=true;setSaving(true);report('Đang xác minh trạng thái trước khi xác nhận…');
  const verified:Target[]=[],skipped:typeof errors=[];
  try{
   for(const accountId of new Set(targets.map(t=>t.accountId))){
    const list=targets.filter(t=>t.accountId===accountId);
    for(let i=0;i<list.length;i+=100){
     if(!active.current||current.current!==signature)return;
     const batch=list.slice(i,i+100);
     const result=await request({action:'deliveryBatch',accountId,ids:[...new Set(batch.map(t=>t.adId))]});
     if(result.canEdit!=null)grant(prev=>({...prev,[accountId]:!!result.canEdit}));
     if(result.states)setLive(prev=>merge(prev,result.states!));
     for(const item of batch){
      const state=result.states?.[item.key];
      if(result.canEdit&&state?.status===item.expectedStatus)verified.push(item);
      else skipped.push({item,status,message:result.error||(!result.canEdit?'Không có quyền quản lý':state?'Trạng thái đã đổi, không gửi lệnh':'Chưa xác minh được trạng thái')});
     }
    }
   }
   if(!active.current||current.current!==signature)return;
   fail(skipped);report('');
   if(verified.length)confirm({items:verified,status});
  }finally{writing.current=false;setSaving(false)}
 }
 async function submit(){
  if(!pending||writing.current||locked)return;
  const {items,status}=pending;
  writing.current=true;setSaving(true);confirm(null);fail([]);
  const failed:typeof errors=[...errors],done:Target[]=[];
  try{
   for(const [idx,item] of items.entries()){
    if(signature!==current.current)break;
    report('Đang xử lý '+(idx+1)+' / '+items.length);
    const result=await request({...item,action:'changeDelivery',status});
    if(result.canEdit===false)grant(prev=>({...prev,[item.accountId]:false}));
    if(result.states)setLive(prev=>merge(prev,result.states!));
    if(result.error||result.states?.[item.key]?.status!==status)failed.push({item,status,message:result.error||'Chưa xác nhận'});
    else done.push(item);
    if(result.saved===false)note('Meta đã cập nhật nhưng chưa lưu được bản trạng thái.');
   }
   report('Meta xác nhận '+done.length+'/'+items.length+' · '+(status==='ACTIVE'?'Bật':'Tạm dừng'));
   fail(failed);bump(x=>x+1)
  }finally{writing.current=false;setSaving(false)}
  await refresh(true,items);
 }
 const disabled=locked||saving;
 const lastCheck=time?'Trạng thái Meta · '+new Date(time).toLocaleTimeString('vi-VN'):'Trạng thái từ bản lưu';
 const tools=<>
 {(refreshing||notice||progress||errors.length>0)&&<div className="pulse-tools"><small role="status">{refreshing?'Đang cập nhật trạng thái…':''} {notice}</small>
 {progress&&<span role="status">{progress}</span>}
 {errors.length>0&&<details><summary>{errors.length} chưa thành công</summary>{errors.map(x=><p key={x.item.key}>{x.item.name} · {x.item.id} · {x.message}</p>)}
 <button disabled={disabled} onClick={()=>prepare(errors.map(x=>x.item),errors[0].status)}>Thử lại các mục lỗi</button></details>}</div>}
 {pending&&<Panel title={(pending.status==='ACTIVE'?'Bật':'Tạm dừng')+' trên Meta · '+pending.items.length+' mục'} close={()=>confirm(null)}>
 {errors.length>0&&<p>Đã loại {errors.length} mục chưa xác minh hoặc có thay đổi. Chỉ gửi danh sách dưới đây.</p>}
 <strong>{pending.status==='ACTIVE'?'Có thể phát sinh chi phí theo ngân sách hiện tại.':'Phân phối của các mục này và cấp dưới sẽ dừng.'}</strong>
 <p>Giữ nguyên công tắc của các cấp khác. Mỗi mục sẽ được xác minh lại trước khi gửi.</p>
 {pending.items.map(x=><section key={x.key}><b>{levels[x.level]} · {x.name}</b><p>TK {x.accountId} · ID {x.id}</p></section>)}
 <div className="pulse-tools"><button onClick={()=>confirm(null)}>Hủy</button><button disabled={disabled} className="pulse-primary" onClick={submit}>Xác nhận {pending.status==='ACTIVE'?'bật':'tạm dừng'}</button></div></Panel>}
 </>;
 return {lines,lastCheck,tools,refresh,allowed,prepare,disabled,saving,revision,signature};
}
export const DeliveryContext=createContext<ReturnType<typeof useDelivery>|null>(null);
export function useSwitches(){
 const context=useContext(DeliveryContext);
 const [checked,set]=useState<Map<string,Target>>(new Map());
 const [bulk,showBulk]=useState(false);
 const [account,restrict]=useState(''),[campaign,filter]=useState('');
 useEffect(()=>{set(new Map());restrict('');filter('')},[context?.signature,context?.revision]);
 function cell(item:Target){
  const on=item.expectedStatus==='ACTIVE',known=on||item.expectedStatus==='PAUSED',allowed=context?.allowed(item);
  return <div className="toggle-cell" onClick={e=>e.stopPropagation()}>
  <label><input type="checkbox" aria-label={'Chọn '+item.name} disabled={!allowed||context?.disabled} checked={checked.has(item.key)} onChange={()=>set(prev=>{
   const next=new Map(prev);if(next.has(item.key))next.delete(item.key);else next.set(item.key,item);return next
  })}/></label>
  <button type="button" role="switch" aria-checked={on} aria-label={levels[item.level]+' · '+item.name} title={!known?'Chưa xác minh công tắc':!allowed?'Chỉ xem':on?'Tạm dừng':'Bật'} className={'live-toggle'+(!known?' unknown':'')} disabled={!allowed||context?.disabled} onClick={()=>context?.prepare([item],on?'PAUSED':'ACTIVE')}>{!known?'?':null}</button>
  </div>
 }
 function toolbar(items:Target[],poor:Target[],tree:Row[],names:Record<string,string>){
  if(!context)return null;
  const available=new Map(items.map(x=>[x.key,x]));
  if(checked.size)for(const row of tree)for(const level of [1,2]){
   const item=target(row,level);if(checked.has(item.key))available.set(item.key,item);
  }
  const selected=[...available.values()].filter(x=>checked.has(x.key)&&context.allowed(x));
  const scope=items.filter(x=>(!account||x.accountId===account)&&(!campaign||x.campaignId===campaign)&&context.allowed(x));
  const ids=[...new Set(items.map(x=>x.accountId))];
  const campaigns=[...new Map(items.filter(x=>!account||x.accountId===account).map(x=>[x.campaignId,x.campaignName])).entries()];
  const pick=(list:Target[])=>set(new Map(list.map(x=>[x.key,x])));
  const accountLabel=(id:string)=>names[id]&&names[id]!==id?names[id]+' · '+id:id;
  return <><button type="button" aria-expanded={bulk} onClick={()=>showBulk(!bulk)}>Chọn hàng loạt {bulk?'▴':'▾'}</button>
  {bulk&&<div className="bulk-scope">
  <strong>{levels[items[0]?.level||0]}</strong>
  <select title={account?accountLabel(account):"Mọi tài khoản"} aria-label="Tài khoản chọn hàng loạt" value={account} onChange={e=>{pick([]);restrict(e.target.value);filter('')}}><option value="">Mọi tài khoản</option>{ids.map(id=><option key={id} value={id}>{accountLabel(id)}</option>)}</select>
  <select aria-label="Chiến dịch chọn hàng loạt" value={campaign} onChange={e=>{pick([]);filter(e.target.value)}}><option value="">Mọi chiến dịch</option>{campaigns.map(([id,name])=><option value={id} key={id}>{name} · {id}</option>)}</select>
  <button onClick={()=>pick(scope)}>Chọn cả {scope.length} mục</button>
  {!!poor.length&&<button onClick={()=>pick(scope.filter(x=>poor.some(y=>x.key===y.key)))}>Chọn kém hiệu quả</button>}</div>}
  {!!selected.length&&<div className="pulse-tools bulk-selected"><b>Đã chọn {selected.length}</b>{['ACTIVE','PAUSED'].map(s=><button key={s} disabled={context.disabled||!selected.some(x=>x.expectedStatus!==s)} onClick={()=>context.prepare(selected,s)}>{s==='ACTIVE'?'Bật':'Tạm dừng'}</button>)}<button onClick={()=>pick([])}>Bỏ chọn</button></div>}</>
 }
 return {cell,toolbar,checked,clear:()=>{set(new Map());restrict("");filter("")}};
}

import {patchDelivery} from "@/lib/report-device";
