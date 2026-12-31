import {useState} from 'react';
import type {LauncherSettings} from '@/lib/launcher-settings';

type Image={hash:string;name:string;url:string};
export function MetaImages({account,s,change}:{account:string;s:LauncherSettings;change:(v:Partial<LauncherSettings>)=>void}){
 const [images,set]=useState<Image[]>([]),[busy,lock]=useState(false),[note,tell]=useState(''),[after,next]=useState(''),[query,search]=useState('');
 const hashes=s.imageHashes.split(',').filter(Boolean);
 async function load(cursor?:string){
  if(busy)return;
  lock(true);tell('');
  try{
   const response=await fetch('/api/launcher/meta-snapshots',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'images',scopeId:account,refresh:true,after:cursor})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error);
   set([...new Map<string,Image>([...cursor?images:[],...data.items].map(x=>[x.hash,x])).values()]);
   next(data.after||'');
   if(!data.items.length)tell('Không có ảnh trong trang này.');
  }catch(e){tell(e instanceof Error?e.message:'Không tải được ảnh.')}finally{lock(false)}
 }
 function choose(list:string[]){change({imageHashes:list.join(','),imageAccount:account})}
 return <section className="space-y-3">
 <div className="flex flex-wrap gap-3"><button type="button" disabled={!account||busy} onClick={()=>load()}>{busy?'Đang tải…':'Tải ảnh từ tài khoản Meta'}</button>
 <span>{hashes.length} ảnh · {s.creativeFormat==='carousel'?'Chọn 2–10 ảnh theo thứ tự thẻ':'Chọn 1 ảnh'}</span></div>
 {!account&&<small>Chọn một tài khoản để dùng ảnh của Meta.</small>}
 {hashes.length>0&&<div className="flex flex-wrap gap-2">{hashes.map((h,i)=><button key={h} type="button" onClick={()=>choose(hashes.filter(x=>x!==h))}>{i+1}. {images.find(x=>x.hash===h)?.name||h.slice(0,8)} ×</button>)}</div>}
 {images.length>0&&<input type="search" placeholder="Tìm ảnh theo tên" value={query} onChange={e=>search(e.target.value)}/>}
 <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">{images.filter(x=>x.name.toLowerCase().includes(query.toLowerCase())).map(x=><button type="button" key={x.hash} aria-pressed={hashes.includes(x.hash)} disabled={hashes.length>=10&&!hashes.includes(x.hash)} onClick={()=>choose(hashes.includes(x.hash)?hashes.filter(h=>h!==x.hash):s.creativeFormat==='carousel'?[...hashes,x.hash]:[x.hash])}>
 {x.url&&<img src={x.url} loading="lazy" referrerPolicy="no-referrer" alt="" className="aspect-square w-full object-cover"/>}<span className="block truncate">{x.name}</span></button>)}</div>
 {after&&<button type="button" disabled={busy} onClick={()=>load(after)}>Tải thêm ảnh</button>}<small role="status">{note}</small>
 </section>
}
