type Local={payload:Record<string,unknown>;version:number;time:number};
export function workingCopy(owner:string,value?:Local){
 return new Promise<Local|undefined>((resolve,reject)=>{
  const open=indexedDB.open('ads-launcher-device',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('draft',value?'readwrite':'readonly'),s=tx.objectStore('draft');
   const query=s.get(owner);
   query.onsuccess=()=>{if(value&&(!query.result||query.result.version<=value.version))s.put(value,owner)};
   tx.oncomplete=()=>{db.close();resolve(query.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
