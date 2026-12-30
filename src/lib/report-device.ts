import {splitHistory,historyWindow,type SavedDay} from './report-history';
export const settingKey=(key:string,uid:string)=>['filters','advice-filter','charts-v1','ads-groups'].some(p=>key===p+':'+uid)||['report-layout-2','advice-layout-1'].some(p=>['true','false','undefined'].some(v=>[p+':'+uid+':'+v,p+':'+uid+':'+v+':level'].includes(key)));
export function knownVersions(ids:string[],local:Record<string,any>,period:{since:string;until:string}){
 return Object.fromEntries(ids.map(id=>{
  const row=local[id];
  return [id,row?.since===period.since&&row?.until===period.until&&row.loaded?.some((v:{account:string})=>v.account===id)?row.version:'']
 }))
}
export function hydrate(uid:string,settings:Record<string,string>){
 try{for(const [key,value] of Object.entries(settings))if(settingKey(key,uid))localStorage.setItem(key,value)}catch{}
}
const timers=new Map<string,ReturnType<typeof setTimeout>>();
export function preference(key:string,value:string){
 if(localStorage.getItem(key)===value)return;
 localStorage.setItem(key,value);
 clearTimeout(timers.get(key));
 timers.set(key,setTimeout(()=>{
  timers.delete(key);
  fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'setting',key,value}),keepalive:true}).then(r=>{if(!r.ok)throw Error()}).catch(()=>window.dispatchEvent(new Event('report-setting-error')))
 },450))
}
type Entry={key:string;uid:string;part:any};
function transaction<T>(fn:(store:IDBObjectStore,done:(v:T)=>void)=>void){
 return new Promise<T>((resolve,reject)=>{
  const request=indexedDB.open('ads-report-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('reports',{keyPath:'key'});
  request.onerror=request.onblocked=()=>reject(Error('IndexedDB'));
  request.onsuccess=()=>{
   const db=request.result;
   try{
    const tx=db.transaction('reports','readwrite');
    let result:T;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(tx.error);
    fn(tx.objectStore('reports'),v=>{result=v});
   }catch(e){reject(e)}finally{db.close()}
  }
 })
}
export function cachedReports(uid:string,allowed:string[],ids:string[],prune=true){
 return transaction<Record<string,any>>((s,done)=>{
  const map:Record<string,any>={};
  const keys=s.getAllKeys();
  keys.onsuccess=()=>{
   const range=historyWindow();
   if(prune)for(const key of keys.result){
    const [owner,id,date]=String(key).split(':');
    if(owner!==uid||!allowed.includes(id)||(date&&(date<range.since||date>range.until)))s.delete(key);
   }
   for(const id of ids.filter(id=>allowed.includes(id))){
    const q=s.get(uid+':'+id);
    q.onsuccess=()=>{const e:Entry=q.result;if(e?.uid===uid&&Array.isArray(e.part?.lines)&&Array.isArray(e.part.loaded)&&e.part.version)map[id]=e.part}
   }
   done(map)
  }
 })
}
export function saveReport(uid:string,id:string,part:any){
 return transaction<void>((s,done)=>{
  for(const [date,day] of Object.entries(splitHistory(part)))putDay(s,uid,id+':'+date,day);
  const key=uid+':'+id,q=s.get(key);
  q.onsuccess=()=>{
   const old=q.result?.part;
   if(part.version&&(!old||old.version<=part.version)){
    const {records,canManage,previous,...snapshot}=part;
    s.put({key,uid,part:snapshot})
   }
   done()
  }
 })
}
export function clearReports(){return transaction<void>((s,done)=>{s.clear();done()})}
export function patchDelivery(uid:string,states:Record<string,{at:number}>){
 return transaction<void>((s,done)=>{
  for(const id of new Set(Object.keys(states).map(k=>k.split(':')[0]))){
   const q=s.get(uid+':'+id);
   q.onsuccess=()=>{
    const entry=q.result;if(!entry)return;
    const live=entry.part.deliveryStates??={};
    for(const [k,v] of Object.entries(states))if(k.startsWith(id+':')&&(!live[k]||live[k].at<v.at))live[k]=v;
    s.put(entry)
   }
  }
  done()
 })
}

export function readDays(uid:string,ids:string[],dates:string[]){
 return transaction<Record<string,SavedDay>>((s,done)=>{
  const out:Record<string,SavedDay>={};
  for(const id of ids)for(const date of dates){
   const k=id+':'+date,q=s.get(uid+':'+k);
   q.onsuccess=()=>{if(q.result?.day)out[k]=q.result.day}
  }
  done(out)
 })
}
function putDay(s:IDBObjectStore,uid:string,k:string,day:SavedDay){
 const key=uid+':'+k,q=s.get(key);
 q.onsuccess=()=>{if(!q.result||q.result.day.started<day.started)s.put({key,uid,day})}
}
export function writeDays(uid:string,days:Record<string,SavedDay>){
 return transaction<void>((s,done)=>{
  for(const [k,day] of Object.entries(days))putDay(s,uid,k,day);
  done()
 })
}
