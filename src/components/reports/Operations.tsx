'use client';
import {useRouter,usePathname} from 'next/navigation';
import {allocationMetrics,objectiveOf,formatOf} from '@/lib/report-media';
import {stats} from '@/lib/report-stats';
import {Panel,Popup,Ranges} from './Panels';
import {normalizeResult,suggestion,type Row as Line} from '@/lib/meta-report';
import {RefreshCw} from 'lucide-react';
function sum(rows:Line[],field:keyof Line){return rows.length&&rows.every(r=>typeof r[field]==='number')?rows.reduce((v,r)=>v+Number(r[field]),0):null}
import {useEffect,useState,useRef} from 'react';
import {localLines,datesIn,historyWindow,historyWarning} from '@/lib/report-history';
import {readDays} from '@/lib/report-device';
import {SavedHistory} from './SavedHistory';
import {AccountPicker,type Account} from './AccountPicker';
import type {Day} from '@/lib/report-stats';

import {Metrics} from './Metrics';
import {reportCsv} from '@/lib/report-export';
type RecordRow={scope:string;ref:string;kind:string;data:{market:string;product:string;source?:string;orders:number;revenue:number;cost:number;decision:string;active:boolean;notify:boolean;last?:string;error?:boolean}};
type Snapshot={lines:Line[];loaded:{time:string;account:string}[]};
type Data=Snapshot&{started?:string;canManage?:boolean;records:RecordRow[];accounts:string[];previous:Snapshot;previousRef:string};
const fmt=(n:number|null)=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const pct=(a:number|null,b:number|null)=>a!=null&&b?fmt(a*100/b)+'%':'—';
const date=(n=0,zone='Asia/Ho_Chi_Minh')=>{
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return new Date(Date.parse(parts)-n*86400000).toISOString().slice(0,10);
};
const unique=(xs:string[])=>[...new Set(xs.filter(Boolean))];
async function send(body:object,signal?:AbortSignal){
 const res=await fetch('/api/operations',{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await res.json();if(!res.ok)throw Error(d.error);return d;
}
const key=(r:Line)=>r.account+':'+r.id;
import {ReportCharts} from './ReportCharts';
import {AdTable} from './AdTable';
import {ConnectionOverview} from './ConnectionOverview';
import {DeliveryContext,useDelivery} from './LiveControls';
import {Recommendations} from './Recommendations';
import {AccountGrants} from './AccountGrants';
export function Operations({recommendations=false}:{recommendations?:boolean}){
 const router=useRouter(),path=usePathname();
 const [advanced,setAdvanced]=useState<Record<string,string>>({});
 const [format,setFormat]=useState(''),[delivery,setDelivery]=useState('');
 const [visited,visit]=useState(recommendations);
 const [pageAccount,restrict]=useState('');
 const [draft,change]=useState<Record<string,string>>({});
 useEffect(()=>{if(recommendations)visit(true);fullscreen(false);focus('');show(false)},[path,recommendations]);
  const [review,setReview]=useState('');
 const [salesReady,setSalesReady]=useState(false);
 const [market,setMarket]=useState('');
 const [uid,user]=useState(''),[directory,update]=useState<Account[]>([]),[loading,listing]=useState(false);
 const [selection,pick]=useState<string[]>([]),[from,start]=useState(date(6)),[to,end]=useState(date());
 const [sync,popup]=useState(false),[device,deviceNote]=useState('');
 const cacheFail=()=>deviceNote('Bộ nhớ thiết bị chưa sẵn sàng. Đang dùng bản máy chủ.');
 const [progress,status]=useState<Record<string,string>>({}),[tasks,store]=useState<Record<string,Data&{daily:Day[]|null;since:string;until:string}>>({});
 const [attempt,remember]=useState({since:'',until:'',accounts:[] as string[]});
 const [current,setCurrent]=useState({since:'',until:'',accounts:[] as string[]});
 const [compare,setCompare]=useState(false),[loadingReports,working]=useState(false);
 const ctrl=useRef<AbortController|null>(null);
 const [focused,focus]=useState(''),[full,fullscreen]=useState(false);
 const {since,until,accounts}=current;
 const account=accounts.length===1?accounts[0]:'';
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [dim,setDim]=useState('age'),[segments,setSegments]=useState<Record<string,string>[]>([]);
 const [tab,setTab]=useState('Quảng cáo'),[product,setProduct]=useState(''),[goal,setGoal]=useState(''),[search,setSearch]=useState('');
 const [admin,setAdmin]=useState(false);
 const names=Object.fromEntries(directory.map(a=>[a.id,a.name]));
 const parts=accounts.map(id=>tasks[id]).filter(Boolean);
 const data:Data|undefined=parts.length?{accounts,lines:parts.flatMap(p=>p.lines),loaded:parts.flatMap(p=>p.loaded),records:parts.flatMap(p=>p.records),previousRef:parts[0].previousRef,previous:{lines:parts.flatMap(p=>p.previous?.lines||[]),loaded:parts.flatMap(p=>p.previous?.loaded||[])}}:undefined;
 const daily=parts.flatMap(p=>p.daily||[]);
 const previous=!!data?.previous.loaded.length;
 async function reload(){
  listing(true);
  try{const info=await send({action:'list'});update(info.accounts);pick(prev=>prev.filter(id=>info.accounts.some((a:Account)=>a.id===id)));setNotice(info.partial?'Chưa tải đủ danh sách Meta. Kiểm tra quyền.':'')}
  catch{setNotice('Không thể tải danh sách tài khoản.')}finally{listing(false)}
 }
 function cancel(){
  ctrl.current?.abort();working(false);
  status(p=>Object.fromEntries(Object.entries(p).map(([id,s])=>[id,['Chờ','Đang tải','Đang so sánh','Đang tải số liệu theo ngày'].includes(s)?'Đã hủy':s])));
 }
 async function load(...args:Parameters<typeof perform>){
  const [request,restore,retry,compare,owner]=args;
  if(!navigator.locks)return perform(...args);
  const key=JSON.stringify(['reports',owner||uid,[...request.accounts].sort(),request.since,request.until,!!restore,retry||'',!!compare]);
  return navigator.locks.request(key,{ifAvailable:!restore},lock=>{
   if(!lock&&restore)return perform(...args);
   if(!lock){setNotice('Một tab khác đang tải kỳ này. Nhấn Tải bản mới nhất khi tab đó hoàn tất.');return}
   return perform(...args)
  })
 }
 async function perform(request:typeof current,restore=false,retry='',withPrevious=false,owner=uid,allowed=directory.map(a=>a.id)){
  if(!request.accounts.length||!request.since||!request.until||request.since>request.until){setNotice('Chọn tài khoản và khoảng ngày hợp lệ.');return}
  ctrl.current?.abort();
  const controller=new AbortController();ctrl.current=controller;
  const signal=controller.signal;
  remember(request);
  const queue=retry?[retry]:request.accounts.slice();
  const same=request.since===since&&request.until===until;
  const mark=(id:string,s:string)=>{if(!signal.aborted)status(p=>({...p,[id]:s}))};
  working(true);setNotice('');setSegments([]);
  status(p=>({...retry?p:{},...Object.fromEntries(queue.map(id=>[id,'Chờ']))}));
  let started=false,revision='';
  const refreshed=new Set<string>();
  const publish=(id:string,part:Data&{daily:Day[]|null;since:string;until:string})=>{
   if(signal.aborted)return;
   if(!started){
    started=true;setFiltered(false);
    if(!same||filtered)store({});
    else if(!retry&&!restore)store(p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{...v,previous:{lines:[],loaded:[]}}])));
    setCurrent(request);focus('');
   }
   store(p=>({...p,[id]:part}));
  };
  const params={since:request.since,until:request.until};
  if(restore){
   try{
    const local:Record<string,any>=await cachedReports(owner,allowed,queue).catch(()=>{cacheFail();return {}});
    const next:typeof tasks={};
    let changed=0;
    for(let i=0;i<queue.length;i+=20){
     const selected=queue.slice(i,i+20);
     const known=knownVersions(selected,local,params);
     const deliveryKnown=Object.fromEntries(selected.map(id=>[id,local[id]?.stamp]));
     const batch=await send({action:'restoreBatch',owner,selected,known,deliveryKnown,...params},signal);
     if(signal.aborted)return;
     for(const id of selected){
      const item=batch.parts[id];
      if(!item){mark(id,'Chưa có bản lưu đúng kỳ');continue}
      const base=item.report||local[id];
      const part={...base,accounts:[id],stamp:item.stamp,version:item.version,canManage:item.canManage,records:item.records,previous:{lines:[],loaded:[]},deliveryStates:{...base.deliveryStates,...item.states}};
      next[id]=part;
      if(item.report||base.stamp!==item.stamp)await saveReport(owner,id,part).catch(cacheFail);
      if(item.report)changed++;
      mark(id,item.report?'Đã khôi phục từ máy chủ':'Đã khôi phục từ thiết bị')
     }
    }
    if(signal.aborted)return;
    if(Object.keys(next).length){
     setFiltered(false);store(next);setCurrent(request);focus('');
     if(Object.keys(next).length<queue.length)setNotice('Một số tài khoản thiếu bản lưu cùng kỳ. Xem chi tiết trong Đồng bộ.');
     else if(sync)setNotice(changed?'Đã cập nhật '+changed+' tài khoản.':'Bạn đang sử dụng bản báo cáo mới nhất.');
    }else setNotice('Chưa có bản lưu đúng kỳ. Chọn Đồng bộ Meta để lấy báo cáo.');
   }catch{if(!signal.aborted)setNotice('Không đọc được bản lưu. Vui lòng thử lại.')}
   finally{if(!signal.aborted)working(false)}
   return
  }
  async function worker(){
   while(!signal.aborted&&queue.length){
    const id=queue.shift()!;mark(id,'Đang tải');
    let completed=false;
    try{
     const part=await send({action:'read',owner,account:id,...params},signal);
     if(signal.aborted)return;
     if(part.missing){mark(id,'Chưa có bản lưu');continue}
     refreshed.add(id);
     if(part.started>revision)revision=part.started;
     part.previous={lines:[],loaded:[]};
     publish(id,{...part});completed=true;await saveReport(owner,id,part).catch(cacheFail);
     if(!restore&&part.daily===null){
      mark(id,'Đang tải số liệu theo ngày');
      const extra=await send({action:'dailySeries',owner,account:id,revision:part.started,...params},signal).catch(()=>null);
      if(signal.aborted)return;
      if(extra){part.daily=extra.daily;part.version=extra.version;publish(id,{...part});await saveReport(owner,id,part).catch(cacheFail)}
     }
     if(withPrevious){
      mark(id,'Đang so sánh');
      const [s,u]=part.previousRef.split('_');
      const prior=await send({action:'compare',owner,account:id,since:s,until:u},signal);
      publish(id,{...part,previous:prior});
     }
     mark(id,part.daily===null?'Thiếu số liệu theo ngày':restore?'Đã khôi phục':'Hoàn thành');
    }catch{mark(id,completed?'Lỗi kỳ trước':'Lỗi tải')}
   }
  }
  await Promise.all([worker(),worker(),worker()]);
  if(signal.aborted)return;
  if(started&&!restore){
   try{await send({action:'preferences',revision,owner,selected:request.accounts,...params},signal)}catch{if(!signal.aborted)setNotice('Không lưu được lựa chọn tài khoản.')}
  }
  if(started&&refreshed.size<(retry?1:request.accounts.length))setNotice('Đồng bộ chưa đủ tài khoản. Các bản cũ cùng kỳ được giữ lại. Xem chi tiết trong Đồng bộ.');
  if(!started&&!restore)setNotice('Không lấy được dữ liệu mới. Bản đã lưu được giữ nguyên.');
  if(!signal.aborted)working(false);
 }
 useEffect(()=>{
  let ok=true;
  const warn=()=>deviceNote('Không đồng bộ được thiết lập giao diện.');
  window.addEventListener('report-setting-error',warn);
  send({action:'bootstrap'}).then(d=>{
   if(!ok)return;
   hydrate(d.uid,d.settings);user(d.uid);update(d.accounts);setAdmin(d.admin);setSalesReady(d.salesReady);
   const pref=d.prefs&&d.last.some((r:any)=>r.since===d.prefs.since&&r.until===d.prefs.until&&d.prefs.selected.includes(r.scope))?d.prefs:d.last[0];
   if(!pref)void clearReports().catch(cacheFail);
   if(pref){
    const ids:string[]=(pref.selected||d.last.filter((a:any)=>a.since===pref.since&&a.until===pref.until).map((a:any)=>a.scope)).filter((id:string)=>d.accounts.some((x:Account)=>x.id===id));
    pick(ids);start(pref.since);end(pref.until);
    if(ids.length)void load({accounts:ids,since:pref.since,until:pref.until},true,'',false,d.uid,d.accounts.map((a:Account)=>a.id));
   }
   const q=new URLSearchParams(location.search);
   if(q.get('review')==='pending')setReview('pending');
   setSearch(q.get('search')||'');
  }).catch(()=>{if(ok)setNotice('Không đọc được báo cáo gần nhất.')});
  return()=>{window.removeEventListener('report-setting-error',warn);ok=false;ctrl.current?.abort()};
 },[]);
 useEffect(()=>{const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')fullscreen(false)};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[]);
 async function run(fn:()=>Promise<void>,msg='Đã cập nhật.'){
  setBusy(true);
  try{await fn();await load(current,true);setNotice(msg)}catch(e){setNotice(e instanceof Error?e.message:'Không thể cập nhật.')}finally{setBusy(false)}
 }
 function mutate(action:string,extra:object){return send({action,since,until,account,...extra})}
 const [filtered,setFiltered]=useState(false);
 const missingDays=accounts.filter(id=>tasks[id]?.daily===null);
 async function repair(){
  const controller=new AbortController();ctrl.current=controller;
  working(true);setNotice('');remember(current);
  let failures=0;
  try{
   for(const id of missingDays){
    if(controller.signal.aborted)return;
    const part=tasks[id];
    status(p=>({...p,[id]:'Đang tải số liệu theo ngày'}));
    try{
     const result=await send({action:'dailySeries',owner:uid,account:id,revision:part.started,since,until},controller.signal);
     if(controller.signal.aborted)return;
     const next={...part,daily:result.daily,version:result.version};
     await saveReport(uid,id,next).catch(cacheFail);
     if(controller.signal.aborted)return;
     store(p=>({...p,[id]:next}));status(p=>({...p,[id]:'Hoàn thành'}));
    }catch{
     if(controller.signal.aborted)return;
     failures++;status(p=>({...p,[id]:'Thiếu số liệu theo ngày'}))
    }
   }
   setNotice(failures?'Chưa tải đủ dữ liệu ngày. Thử đồng bộ khoảng ngắn hơn.':'Đã bổ sung số liệu theo ngày.');
  }finally{if(!controller.signal.aborted)working(false)}
 }
 async function filterDevice(){
  const range=historyWindow();
  const dates=from>=range.since&&to<=range.until?datesIn(from,to):[];
  if(!dates.length||from<range.since||to>range.until){setNotice('Chọn ngày trong 61 ngày gần nhất.');return}
  const startMs=Date.parse(from)-dates.length*86400000;
  const prior=compare?dates.map((_,i)=>new Date(startMs+i*86400000).toISOString().slice(0,10)):[];
  if(compare&&prior[0]<range.since){setNotice('Kỳ so sánh vượt lịch sử 61 ngày. Tắt So kỳ trước để lọc.');return}
  setBusy(true);setNotice('');
  try{
   const snapshots=await cachedReports(uid,directory.map(a=>a.id),selection,false);
   const archive=await readDays(uid,selection,[...prior,...dates]);
   const next:typeof tasks={},errors:string[]=[];
   for(const id of selection){
    const saved=snapshots[id]||tasks[id];
    if(!saved){errors.push((names[id]||id)+' thiếu bản quảng cáo');continue}
    const exact=saved.since===from&&saved.until===to;
    const days=dates.map(date=>archive[id+':'+date]);
    const missing=[...prior,...(exact?[]:dates)].filter(date=>!archive[id+':'+date]);
    if(missing.length){errors.push((names[id]||id)+' thiếu '+missing.length+' ngày ('+missing.slice(0,3).join(', ')+(missing.length>3?'…':'')+')');continue}
    const previous={loaded:compare?[{account:id,time:saved.started}]:[],lines:compare?localLines(id,saved.lines,prior.map(date=>archive[id+':'+date])):[]};
    const base={...saved,previous,canManage:tasks[id]?.canManage,records:tasks[id]?.records.filter(r=>r.kind==='market'||r.kind==='schedule')||[]};
    next[id]=exact?base:{...base,lines:localLines(id,saved.lines,days),since:from,until:to,
     daily:days.flatMap(d=>d.rows),loaded:[{account:id,time:days.map(d=>d.started).sort()[0]}]};
   }
   if(errors.length){setNotice(errors.join(' · ')+'. Chưa đổi báo cáo. Mở Bản lưu và lịch sử để lấy dữ liệu ngày từ máy chủ.');return}
   setFiltered(true);store(next);setCurrent(requestPlan);setSegments([]);focus('');reset();setTab('Quảng cáo');popup(false);status({});
  }catch(e){setNotice(e instanceof Error?e.message:'Không đọc được dữ liệu trên máy.')}
  finally{setBusy(false)}
 }
 async function latest(){
  if(dirty)return load(requestPlan,true);
  working(true);
  try{
   const d=await send({action:'bootstrap',owner:uid});
   const ids:string[]=d.prefs?.selected?.filter((id:string)=>d.accounts.some((a:Account)=>a.id===id))||[];
   const plan=ids.length?{accounts:ids,since:d.prefs.since,until:d.prefs.until}:requestPlan;
   pick(plan.accounts);start(plan.since);end(plan.until);update(d.accounts);
   await load(plan,true,'',false,uid,d.accounts.map((a:Account)=>a.id));
  }catch{setNotice('Không kiểm tra được phiên bản máy chủ.')}finally{working(false)}
 }
 const shortDate=(day:string)=>day.split('-').reverse().join('/');
 function preset(n:number){
  const zones=unique(directory.filter(a=>selection.includes(a.id)).map(a=>a.zone||''));
  const zone=zones.length===1?zones[0]:'Asia/Ho_Chi_Minh';
  if(n<0){
   const today=date(0,zone),first=today.slice(0,8)+'01',last=new Date(Date.parse(first)-86400000).toISOString().slice(0,10);
   return n===-1?[first,today]:[last.slice(0,8)+'01',last]
  }
  return [date(n===1?1:Math.max(0,n-1),zone),date(n===1?1:0,zone)]
 }
 const dateWarning=historyWarning(from,to,compare);
 const requestPlan={accounts:selection,since:from,until:to};
 const dirty=sync&&(current.since!==from||current.until!==to||JSON.stringify(current.accounts)!==JSON.stringify(selection));
 const control=useDelivery(data?.lines??[],parts,path==='/actions'||path==='/ad-accounts/evaluation',dirty||busy||loadingReports,uid);
 const lines=control.lines.map(normalizeResult);
 const markets=new Map(data?.records.filter(x=>x.kind==='market').map(x=>[x.scope,x.data.market]));
 const filter=(r:Line)=>(!pageAccount||r.account===pageAccount)&&(!format||(format==='video'?formatOf(r)==='Video':formatOf(r)==='Ảnh'))&&(!delivery||(delivery==='spent'?(r.spend||0)>0:r.delivery===delivery))&&Object.entries(advanced).every(([k,v])=>{
 if(!v)return true;
 const m=stats([r]),value=m[k.slice(1) as keyof typeof m];
 return typeof value==='number'&&(k[0]==='a'?value>=+v:value<=+v)
 })&&(!market||markets.get(r.account)===market)&&(!product||r.product===product)&&(!goal||r.objective===goal)&&[r.name,r.id,r.campaign,r.campaignId,r.setId,r.code,r.set].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 const rows=lines.filter(filter).sort((a,b)=>(b.spend??0)-(a.spend??0));
 const prev=(data?.previous.lines??[]).map(normalizeResult);
 const old=new Map(prev.map(r=>[key(r),r]));
 const currencies=unique(rows.map(r=>r.currency));
 const unit=currencies.length===1&&rows.every(r=>r.currency)?currencies[0]:'';
 const spend=unit?sum(rows,'spend'):null;
 const schedule=data?.records.find(r=>r.kind==='schedule'&&r.scope===account)?.data;
 const decisions=data?.records.filter(r=>r.kind==='decision')??[];
 const decided=(r:Line)=>decisions.find(d=>d.scope===r.account&&d.ref.endsWith(':'+r.id))?.data.decision;

 const [filters,show]=useState(false);
 const isTable=tab==='Quảng cáo'||tab==='Video';
 const subset=tab==='Video'?rows.filter(r=>formatOf(r)==='Video'):rows;
 const done=(r:Line)=>!!decided(r)&&decided(r)!=='Mở lại';
 const pending=(r:Line)=>!done(r)&&!!suggestion(r,old.get(key(r)));
 const displayed=subset.filter(r=>!review||(review==='pending'?pending(r):done(r)));
 const clicks=sum(displayed,'linkClicks'),impressions=sum(displayed,'impressions');
 const currency=displayed[0]?.currency;
 const total=currency&&displayed.every(r=>r.currency===currency)?fmt(sum(displayed,'spend'))+' '+currency:'—';
 function reset(){restrict('');setAdvanced({});setDelivery("");setFormat("");setSearch('');setGoal('');setProduct('');setMarket('');setReview('')}
 async function download(excel=false){
 const cells=[['Từ','Đến','Tài khoản','Chiến dịch','Nhóm','Quảng cáo','ID','Mục tiêu Meta','Tối ưu','Sự kiện','Chi tiêu','Tiền','Chỉ số','Kết quả','Giá/KQ','Hiển thị','Tiếp cận','Nhấp liên kết','CTR %','CPM','CPC','Hội thoại','Mua hàng','Đăng ký','Xem trang đích','ThruPlay','Video ID'],...displayed.map(r=>[since,until,r.account,r.campaign,r.set,r.name,r.id,r.campaignGoal,r.opt,r.event,r.spend,r.currency,r.objective,r.results,r.value,r.impressions,r.reach,r.linkClicks,r.linkCtr,r.cpm,r.linkCpc,r.messages,r.purchases,r.registrations,r.landing,r.thruplay,r.videoId])];
  const blob=excel?new Blob([new Uint8Array((await import('@/lib/ops-excel')).makeExcel(cells))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}):new Blob([reportCsv(cells)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ads-'+since+'-'+until+(excel?'.xlsx':'.csv');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const sales=data?.records.filter(r=>r.kind==='sale'&&(!market||markets.get(r.scope)===market)&&(!product||r.data.product===product))??[];
 const actual=(k:'revenue'|'orders'|'cost')=>sales.length?sales.reduce((n,r)=>n+r.data[k],0):null;
 const rev=actual('revenue'),cost=actual('cost');
 const comparable=!lines.some(r=>!r.product&&r.spend!==0)&&account&&product&&!search&&!goal&&unit==='VND'&&sales.length===(Date.parse(until)-Date.parse(since))/86400000+1;


 async function refreshMedia(){
  setBusy(true);setNotice('Đang kiểm tra định dạng và ảnh thu nhỏ…');
  let checked=0,updated=0,failed=0;
  try{
   for(const id of accounts){
    const revision=tasks[id]?.started;if(!revision){failed++;continue}
    try{
     const result=await send({action:'refreshMedia',owner:uid,account:id,since,until,revision});
     if(result.version)await saveReport(uid,id,{...tasks[id],version:result.version,lines:result.lines}).catch(cacheFail);
     checked+=result.checked;updated+=result.updated;
     store(prev=>prev[id]?.started===revision?{...prev,[id]:{...prev[id],lines:result.lines}}:prev);
    }catch{failed++}
   }
   setNotice('Đã gửi kiểm tra '+checked+' bài · Cập nhật '+updated+' bài.'+(failed?' '+failed+' tài khoản chưa cập nhật được.':'')+' Bài thiếu thông tin từ Meta vẫn hiển thị Chưa rõ.');
  }finally{setBusy(false)}
 }
 return <DeliveryContext.Provider value={control}><div className={'ops monitor space-y-4 '+(full?'report-full':'')}>
 <header className="monitor-head"><h1>{recommendations?'Đề xuất chiến dịch':'Báo cáo quảng cáo'}</h1>
 <div className="pulse-tools">
<Popup title="Thao tác" label="•••"><button disabled={control.disabled} onClick={()=>control.refresh(true)}>Làm mới trạng thái Meta</button>{recommendations&&admin&&<AccountGrants/>} <button onClick={()=>fullscreen(!full)}>{full?'Thoát toàn màn hình':'Toàn màn hình'}</button>
 {!recommendations&&isTable&&<select aria-label="Xuất bảng" value="" disabled={!displayed.length||busy} onChange={e=>download(e.target.value==='xlsx')}><option value="" disabled>Xuất bảng</option><option value="xlsx">Excel</option><option value="csv">CSV</option></select>}<button onClick={()=>{reset();setTab('Quảng cáo');fullscreen(false)}}>Đặt lại giao diện</button></Popup>

 </div></header>
 <div className="pulse-tools report-actions">
 {!recommendations&&data&&(<select aria-label="Kiểu báo cáo" value={tab} onChange={e=>{setTab(e.target.value);reset()}}>{['Quảng cáo','Video','Theo ngày','Đối tượng','Doanh thu'].map(x=><option key={x}>{x==='Quảng cáo'?'Chiến dịch':x}</option>)}</select>)}

 {!recommendations&&data&&isTable&&<input aria-label="Tìm quảng cáo" type="search" placeholder="Tìm tên hoặc ID" value={search} onChange={e=>setSearch(e.target.value)}/>}
 {!recommendations&&data&&<button onClick={()=>{change({...advanced,goal,product,delivery,format,review,market});show(true)}}>Bộ lọc</button>}

 <button className="period-button" disabled={busy||control.saving||!uid} onClick={()=>{setNotice('');popup(true)}}>
 {loadingReports?<><RefreshCw size={15} className="animate-spin"/>Đang tải…</>:data?<>{shortDate(since)} – {shortDate(until)} <span>{parts.length} tài khoản</span> ▾</>:'Chọn kỳ và tài khoản'}</button>
 </div>
 {sync&&<Panel title="Kỳ báo cáo và tài khoản" close={()=>popup(false)}>
 <fieldset className="space-y-3 min-w-0" disabled={loadingReports||busy||control.saving}>
 <AccountPicker items={directory} selected={selection} onChange={pick} uid={uid} loading={loading} reload={reload}/>
 <div className="period-presets">
 {([0,1,3,7,14,30,61,-1,-2]).map(n=>{
  const [a,b]=preset(n);
  return <button type="button" key={n} aria-pressed={from===a&&to===b} onClick={()=>{start(a);end(b);setNotice('')}}>
  {n===0?'Hôm nay':n===1?'Hôm qua':n===-1?'Tháng này':n===-2?'Tháng trước':n+' ngày'}</button>
 })}
 </div>
 <div className="sync-dates"><label>Từ ngày<input aria-label="Từ ngày" type="date" value={from} onChange={e=>start(e.target.value)}/></label><label>Đến ngày<input aria-label="Đến ngày" type="date" value={to} onChange={e=>end(e.target.value)}/></label></div>
 {dateWarning&&<div role="status" className="period-warning">⚠ {dateWarning}</div>}
 <label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> So kỳ trước</label>
 <div className="sync-buttons">
 <button className="sync-meta" disabled={!selection.length||loading||!from||!to||from>to} onClick={()=>load(requestPlan,false,'',compare)}><RefreshCw size={15}/> Đồng bộ Meta</button>
 <button className="pulse-primary" title="Lọc bằng dữ liệu đã có trên máy" disabled={!!dateWarning||!selection.length||loading||!from||!to||from>to} onClick={filterDevice}>Áp dụng</button>
 </div>
 </fieldset>
 {!loadingReports&&!filtered&&missingDays.length>0&&<section>
 <b>{missingDays.length} tài khoản thiếu số liệu theo ngày</b>
 <p>Đã có tổng kỳ. Biểu đồ xu hướng và lọc ngày cần số liệu riêng từng ngày.</p>
 <button disabled={busy||control.saving} onClick={repair}>Tải lại dữ liệu ngày từ Meta · {since} → {until}</button>
 </section>}
  {loadingReports&&<button onClick={cancel}>Hủy tải</button>}
 {(loadingReports||Object.values(progress).some(v=>/Lỗi|Thiếu|hủy|Chưa/.test(v)))&&<details open><summary>Tiến độ · {Object.values(progress).filter(s=>/Hoàn thành|khôi phục/.test(s)).length}/{Object.keys(progress).length}</summary>
 {Object.entries(progress).map(([id,s])=><div key={id} className="pulse-tools"><span>{names[id]||id} · {s}{tasks[id]?.loaded[0]?' · '+new Date(tasks[id].loaded[0].time).toLocaleString('vi-VN'):''}</span>{!loadingReports&&tasks[id]?.daily!==null&&/Lỗi|Thiếu|hủy|Chưa/.test(s)&&<button disabled={JSON.stringify(attempt)!==JSON.stringify(requestPlan)} onClick={()=>load(attempt,false,id,compare)}>Thử lại từ Meta</button>}</div>)}</details>}

 {notice&&<p role="status">{notice}</p>}
 <details className="period-options"><summary>Bản lưu và lịch sử</summary>
 {data&&<p>{filtered?'Trên máy':'Bản đã lưu'} · {shortDate(since)} – {shortDate(until)} · {new Date(data.loaded.map(x=>x.time).sort()[0]).toLocaleString('vi-VN')}<br/>{control.lastCheck}</p>}
 <button disabled={!selection.length||loading||busy||loadingReports||control.saving} onClick={latest}>{dirty?'Tải bản lưu đúng kỳ':'Tải bản mới nhất'}</button>
 <SavedHistory key={JSON.stringify([requestPlan,loadingReports])} uid={uid} ids={selection} names={names} since={from} until={to} disabled={loadingReports||loading||busy}/>
 <details><summary>Bộ nhớ thiết bị</summary><p>{device||'Giữ bản báo cáo gần nhất và lịch sử theo ngày trong 61 ngày.'}</p>
 <button disabled={loadingReports} onClick={()=>clearReports().then(()=>deviceNote('Đã xóa bản sao trên thiết bị. Bản máy chủ vẫn được giữ.')).catch(cacheFail)}>Xóa bản sao trên thiết bị</button></details></details>
 </Panel>}
  {!sync&&notice&&<p role="status">{notice}</p>}
 {!data&&!loadingReports&&!notice&&<div className="pulse-panel">{uid?'Chọn kỳ và tài khoản để xem báo cáo.':'Đang đọc bản gần nhất…'}</div>}

 {!data&&uid&&recommendations&&<Recommendations rows={[]} uid={uid} names={names} daily={[]} report={()=>{}} period="" locked/>}
 {data&&<div className="space-y-3">

 {control.tools}
 {!loadingReports&&missingDays.length>0&&<small>Xu hướng ngày thiếu {missingDays.length} tài khoản. Nhấn vào kỳ báo cáo để tải lại.</small>}

 {(visited||recommendations)&&<div hidden={!recommendations}><Recommendations uid={uid} daily={daily} report={(id,adAccount)=>{reset();restrict(adAccount);setTab('Quảng cáo');setSearch(id);router.push('/ad-accounts/evaluation')}} key={uid} rows={lines} names={names} period={since+' → '+until} locked={dirty||busy||loadingReports}/></div>}<div hidden={recommendations} className="space-y-3">
 <div className="pulse-tools">
 {[names[pageAccount],goal,product,delivery,format,review,market,...Object.entries(advanced).filter(x=>x[1]).map(([k,v])=>k.slice(1)+(k[0]==='a'?' ≥ ':' ≤ ')+v)].filter(Boolean).map((v,i)=><small key={i}>{v}</small>)}
 {(pageAccount||Object.values(advanced).some(Boolean)||delivery||format||goal||product||market||search||review)&&<button onClick={reset}>Xóa lọc</button>}
 </div>
 {filters&&<Panel title="Bộ lọc báo cáo" close={()=>show(false)}>
 <small>Điều kiện được áp dụng cho từng quảng cáo trước khi cộng nhóm.</small>
 {Object.entries({product:['Mọi sản phẩm',...unique(lines.map(r=>r.product))],goal:['Mọi mục tiêu',...unique(lines.map(r=>r.objective))],market:['Mọi thị trường',...unique([...markets.values()])] }).map(([key,list])=><select key={key} value={draft[key]||''} onChange={e=>change({...draft,[key]:e.target.value})}>{list.map((x,i)=><option key={i} value={i?x:''}>{x}</option>)}</select>)}
 <select value={draft.delivery} onChange={e=>change({...draft,delivery:e.target.value})}><option value="">Mọi trạng thái</option><option value="ACTIVE">Đang bật</option><option value="PAUSED">Tạm dừng</option><option value="spent">Có chi tiêu</option></select>
 <select value={draft.format} onChange={e=>change({...draft,format:e.target.value})}><option value="">Mọi định dạng</option><option value="video">Video</option><option value="image">Hình ảnh</option></select>
 {isTable&&<select aria-label="Lọc đề xuất" value={draft.review} onChange={e=>change({...draft,review:e.target.value})}>
 <option value="">Tất cả ({subset.length})</option><option value="pending">Có đề xuất ({subset.filter(pending).length})</option><option value="done">Đã xử lý / bỏ qua</option></select>}
 <Ranges values={draft} change={change}/>
 <div className="pulse-tools"><button onClick={()=>{reset();show(false)}}>Xóa lọc</button>
 <button onClick={()=>{preference('filters:'+uid,JSON.stringify(draft));setNotice('Đã lưu bộ lọc.')}}>Lưu bộ lọc</button>
 <button onClick={()=>{const v=localStorage.getItem('filters:'+uid);if(v)change(JSON.parse(v))}}>Dùng bộ đã lưu</button>
 <button className="pulse-primary" onClick={()=>{const {goal,product,market,review,format,delivery,...rest}=draft;setGoal(goal);setProduct(product);setMarket(market);setReview(review);setFormat(format);setDelivery(delivery);setAdvanced(rest);show(false)}}>Áp dụng</button></div>

 <details><summary>Quản lý tài khoản và lịch đồng bộ</summary> <div className="pulse-tools"> {account&&admin&&<button onClick={()=>{const market=prompt('Gắn nhãn thị trường cho toàn TKQC '+account,markets.get(account)||'')?.trim();if(market)void run(async()=>{await mutate('market',{market})})}}>Gán thị trường</button>} </div> {admin&&account&&<details><summary>Tự động đồng bộ hôm qua {schedule?.active?'· Đang bật':'· Tắt'}</summary> <div className="pulse-tools mt-2"><button onClick={()=>run(async()=>{await mutate('schedule',{schedule:{active:!schedule?.active,notify:false}})})}>{schedule?.active?'Tắt lịch':'Bật lịch hàng ngày'}</button> {schedule?.active&&<button onClick={()=>{if(confirm('Thay đổi gửi báo cáo hàng ngày cho TKQC này tới Telegram đã cấu hình?'))void run(async()=>{await mutate('schedule',{schedule:{active:true,notify:!schedule.notify}})})}}>{schedule.notify?'Tắt':'Bật'} báo cáo Telegram</button>}</div><p>{schedule?.error?'Lần đồng bộ gần nhất lỗi. ':schedule?.last?'Kỳ gần nhất '+schedule.last+' · ':''}Cần CRON_SECRET trên Vercel. Chỉ gửi tới kênh đã cấu hình.</p></details>}</details>{admin&&<details><summary>Kết nối</summary><ConnectionOverview/></details>}</Panel>}
 <fieldset disabled={busy} className="min-w-0 space-y-4">

 {isTable&&<section className="metric-strip" aria-label="Tổng hợp hiệu suất">
 <div><span>Tổng chi tiêu</span><strong>{total}</strong></div>
 <div><span>Kết quả</span>{!displayed.length?'—':unique(displayed.map(objectiveOf)).flatMap(label=>allocationMetrics(displayed,label).map(m=>
 <p key={label+m.key} title={m.hint}><b>{m.needsPeriod?'Cần số liệu Meta':fmt(m.results)}{m.partial?'*':''}</b> {m.name}</p>
 ))}</div>
 <div><span>Lượt hiển thị</span><strong>{fmt(impressions)}</strong></div>
 <div><span>Nhấp liên kết</span><strong>{fmt(clicks)}</strong></div>
 <div><span>CTR liên kết</span><strong>{pct(clicks,impressions)}</strong></div>
 <div><span>CPC · {total==='—'?'—':currency}</span><strong>{fmt(stats(displayed).cpc)}</strong></div>
 {goal&&<div><span>Giá / kết quả</span><strong>{fmt(stats(displayed).value)}</strong></div>}
 </section>}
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
 tab==='Theo ngày'?<section className="pulse-panel"><h2>Chi tiêu theo ngày · Từng tài khoản</h2>{!daily.length&&'Chưa có dữ liệu ngày.'}
 {accounts.map(id=><details key={id} open><summary>{names[id]||id}</summary>{unique(daily.filter(d=>d.account===id).map(d=>d.date)).sort().map(day=>{
 const ds=daily.filter(d=>d.account===id&&d.date===day);return <p key={day}>{day} · {fmt(ds.every(d=>d.spend!=null)?ds.reduce((a,b)=>a+b.spend!,0):null)} {lines.find(r=>r.account===id)?.currency}</p>})}</details>)}</section>:
 tab==='Đối tượng'?<section className="pulse-panel space-y-3"><div className="pulse-tools"><select value={dim} onChange={e=>{setDim(e.target.value);setSegments([])}}>{Object.entries({country:'Thị trường',age:'Tuổi',gender:'Giới tính',region:'Khu vực',publisher_platform:'Nền tảng',platform_position:'Vị trí'}).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
 <button disabled={!account} onClick={async()=>{setBusy(true);setNotice('');try{setSegments((await mutate('dimension',{dimension:dim})).rows)}catch{setNotice('Meta không trả phân tích này.')}finally{setBusy(false)}}}>Tải phân tích toàn TKQC</button></div><p>Chọn một tài khoản. Phân tích này không lọc theo sản phẩm.</p>
 {segments.map((s,i)=><div key={i}>{s[dim]} · {s.spend} {s.account_currency} · CTR {pct(Number(s.inline_link_clicks),Number(s.impressions))}</div>)}</section>:

 !displayed.length?<section className="pulse-panel">{!data.loaded.length?'Chưa tải được dữ liệu Meta.':!lines.length?'Không có quảng cáo trong kỳ.':review==='pending'?'Không có đề xuất phù hợp. Bật So kỳ trước rồi lấy dữ liệu để so sánh.':'Không có quảng cáo phù hợp.'}</section>:
 <><ReportCharts refreshMedia={refreshMedia} locked={filtered||busy||dirty||loadingReports} uid={uid} rows={displayed} names={names} daily={daily} old={old} open={focus}/><AdTable key={JSON.stringify([search,product,goal,review,tab])} rows={displayed} old={old} focused={focused} focus={focus} uid={uid} names={names} video={tab==='Video'} decided={decided} save={async(r,decision)=>{
   try{
    await mutate('decision',{account:r.account,id:r.id,decision});
    store(cache=>{
     const part=cache[r.account];if(!part||part.since!==since||part.until!==until)return cache;
     const records=part.records.filter(x=>x.kind!=='decision'||!x.ref.endsWith(':'+r.id));
     records.push({kind:'decision',ref:since+'_'+until+':'+r.id,scope:r.account,data:{decision} as RecordRow['data']});
     return {...cache,[r.account]:{...part,records}};
    });
   }catch{setNotice('Chưa lưu được quyết định.')}
  }}/></>}
 {isTable&&<small>{data.loaded.length}/{account?1:data.accounts.length} tài khoản có dữ liệu · — thiếu số liệu {previous&&' · So với '+data.previousRef.replace('_',' → ')}</small>}
 </fieldset></div></div>}</div></DeliveryContext.Provider>
}

import {knownVersions,cachedReports,saveReport,clearReports,hydrate,preference} from "@/lib/report-device";
