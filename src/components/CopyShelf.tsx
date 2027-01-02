'use client';
import {useEffect,useState} from 'react';
import './resources.css';
export const emptyCopy={name:'',product:'',language:'',text:'',headline:'',description:'',cta:'',link:'',media:''};
type Copy=typeof emptyCopy;
type Saved={ref:string;data:Copy&{parent?:string};updated_at:string};
const labels:Copy={name:'Tên Content',product:'Mã sản phẩm',language:'Ngôn ngữ',text:'Nội dung chính',headline:'Tiêu đề',description:'Mô tả',cta:'CTA (ví dụ SHOP_NOW)',link:'Landing Page HTTPS',media:'Mã media, cách nhau bằng dấu phẩy'};
async function library(copy?:Copy,parent?:string){
 const res=await fetch('/api/library',copy?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...copy,parent})}:{cache:'no-store'});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Không đọc được kho Content.');return data
}
export function CopyPicker({apply,current}:{apply:(c:Copy)=>void;current?:Partial<Copy>}){
 const [list,set]=useState<Saved[]>([]),[note,msg]=useState(''),[id,select]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{library().then(r=>{set(r.items);select(new URLSearchParams(location.search).get('copy')||'')}).catch(e=>msg(e.message))},[]);
 const item=list.find(x=>x.ref===id);
 return <div className="resourceV2"><div className="rv-row"><select value={id} onChange={e=>select(e.target.value)} aria-label="Chọn Content"><option value="">Chọn Content đã lưu</option>{list.map(x=><option key={x.ref} value={x.ref}>{x.data.name} · {x.ref.slice(0,6)}</option>)}</select>
 <button type="button" disabled={!item} onClick={()=>{if(item&&confirm('Dùng nội dung này thay phần chữ đang soạn?\n'+item.data.text.slice(0,400)))apply(item.data)}}>Áp dụng</button>
 {current&&<button type="button" disabled={busy||!current.text?.trim()} onClick={async()=>{const name=prompt('Tên bản mới trong kho dùng chung');if(!name)return;B(true);try{const r=await library({...emptyCopy,...current,name},item?.ref);select(r.ref);msg('Đã lưu vào thư viện.');set((await library()).items)}catch(e){msg((e as Error).message)}finally{B(false)}}}>{item?'Lưu phiên bản mới':'Lưu vào thư viện'}</button>}<small>{note}</small></div></div>
}
export function CopyShelf({media='',admin=false}:{media?:string;admin?:boolean}){
 const [list,set]=useState<Saved[]>([]),[draft,D]=useState({...emptyCopy,media}),[q,Q]=useState(''),[parent,P]=useState(''),[note,N]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{library().then(r=>set(r.items)).catch(e=>N(e.message))},[]);
 const shown=list.filter(x=>(!media||x.data.media.split(',').map(v=>v.trim()).includes(media))&&Object.values(x.data).join(' ').toLowerCase().includes(q.toLowerCase()));
 return <div className={media?'':'rv-cols'}><section className="rv-panel"><div className="rv-row"><h2>Kho Content · {shown.length}</h2><input placeholder="Tìm nội dung, media…" value={q} onChange={e=>Q(e.target.value)}/></div>
 <div className="rv-list">{shown.map(x=><article key={x.ref} className="rv-line space-y-2"><b>{x.data.name} · {x.ref.slice(0,6)}</b><p className="rv-muted">{[x.data.product,x.data.language,x.data.media,new Date(x.updated_at).toLocaleDateString('vi-VN'),x.data.parent?'Từ '+x.data.parent.slice(0,6):''].filter(Boolean).join(' · ')}</p><p className="whitespace-pre-wrap">{x.data.text}</p>
 <div className="rv-row"><button onClick={()=>{D(x.data);P(x.ref);N('Đang soạn phiên bản mới. Bản gốc được giữ lại.')}}>Tạo phiên bản</button><button onClick={()=>{D({...x.data,name:x.data.name+' (bản sao)'});P('')}}>Nhân bản</button><button onClick={()=>navigator.clipboard.writeText(x.data.text).then(()=>N('Đã sao chép.')).catch(()=>N('Trình duyệt chặn sao chép.'))}>Sao chép</button><a className="rv-btn" href={'/launcher?copy='+x.ref}>Tạo Ads</a>{admin&&<a className="rv-btn" href={'/pages?copy='+x.ref}>Đăng Page</a>}</div></article>)}
 {!shown.length&&<p className="rv-muted mt-4">Chưa có nội dung phù hợp. Soạn và lưu bản đầu tiên.</p>}</div></section>
 <section className="rv-panel space-y-2"><div className="rv-row"><h2>{parent?'Phiên bản từ '+parent.slice(0,6):'Soạn Content'}</h2><button onClick={()=>{D({...emptyCopy,media});P('');N('')}}>Tạo mới</button></div>
 {(Object.keys(labels) as (keyof Copy)[]).map(k=><label className="block" key={k}>{labels[k]}{k==='text'?<textarea maxLength={20000} value={draft[k]} onChange={e=>D({...draft,[k]:e.target.value})}/>:<input className="w-full" value={draft[k]} onChange={e=>D({...draft,[k]:e.target.value})}/>}</label>)}
 <button className="rv-primary" disabled={busy||!draft.name.trim()||!draft.text.trim()} onClick={async()=>{B(true);try{const r=await library(draft,parent);P(r.ref);N('Đã lưu bản '+r.ref.slice(0,6));set((await library()).items)}catch(e){N((e as Error).message)}finally{B(false)}}}>Lưu vào kho chung</button> <small role="status">{note}</small></section></div>
}
