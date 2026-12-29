'use client';
import {useEffect,useState} from 'react';
type Post={id:string;title:string;ads:string[]};
type Entry={id:string;author:string;text:string;time:string;own:boolean;hidden:boolean;more:boolean;replies:{name:string;text:string;own:boolean}[]};
type History={kind:string;ref:string;data:{message:string;tag:string;name:string;post:string;when:string;operation:string;state:string}};
type Thread={title:string;url:string;picture:string;items:Entry[];count:number;after?:string};
const states:Record<string,string>={queued:'Đã lên lịch',sending:'Đang gửi · kiểm tra nếu kéo dài',done:'Hoàn thành',verify:'Cần đối chiếu trên Trang',cancelled:'Đã hủy'};
async function call(body:object){
 const res=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await res.json();if(!res.ok)throw Error(data.error);return data;
}
export default function Comments(){
 const [attachment,setAttachment]=useState(''),[inbox,setInbox]=useState<{post:string;entry:Entry}[]>([]),[scanned,setScanned]=useState(0);
 async function scan(){
  const pagePosts=posts.slice(scanned,scanned+10);
  const found:{post:string;entry:Entry}[]=[];
  for(const p of pagePosts){
   const data:Thread=await call({action:'list',page,post:p.id});
   for(const entry of data.items)if(!entry.own&&!entry.more&&!entry.replies.some(r=>r.own))found.push({post:p.id,entry});
  }
  setInbox(old=>[...old,...found]);setScanned(scanned+pagePosts.length)
 }
 const [pages,setPages]=useState<{id:string;name:string}[]>([]),[page,setPage]=useState(''),[account,setAccount]=useState('');
 const [tab,setTab]=useState('Bài Fanpage'),[posts,setPosts]=useState<Post[]>([]),[after,setAfter]=useState(''),[post,setPost]=useState(''),[thread,setThread]=useState<Thread>();
 const [records,setRecords]=useState<History[]>([]),[cron,setCron]=useState(false),[query,setQuery]=useState(''),[reply,setReply]=useState(''),[message,setMessage]=useState(''),[name,setName]=useState(''),[when,setWhen]=useState(''),[batch,setBatch]=useState<string[]>([]);
 const [note,setNote]=useState(''),[busy,setBusy]=useState(false),[pending,setPending]=useState(false);
 const ads=tab==='Bài quảng cáo';
 function clear(){setAttachment('');setInbox([]);setScanned(0);setPosts([]);setPost('');setAfter('');setThread(undefined);setReply('');setBatch([]);setPending(false);setQuery('');setWhen('');setMessage('')}
 async function act(fn:()=>Promise<void>,success=''){
  setBusy(true);setNote('');
  try{await fn();setNote(success)}catch(e){setNote(e instanceof Error?e.message:'Không thể thực hiện.')}finally{setBusy(false)}
 }
 async function history(pid=page){const d=await call({action:'records',page:pid});setRecords(d.items);setCron(d.cron)}
 useEffect(()=>{void act(async()=>{const d=await call({action:'pages'});setPages(d.pages);if(!d.pages.length)throw Error('Chưa tải được danh sách. Nhập ID Trang được cấp quyền.')})},[]);
 async function load(next=false){
  const d=await call({action:ads?'ads':'posts',page,account:account.replace(/^act_/,''),after:next?after:''});
  const map=new Map<string,Post>((next?posts:[]).map(x=>[x.id,x]));
  for(const p of d.items as Post[])map.set(p.id,{...p,ads:[...new Set([...(map.get(p.id)?.ads||[]),...p.ads])]});
  if(!next){setScanned(0);setInbox([]);setBatch([]);setThread(undefined);setPost('');setReply('')}
  setPosts([...map.values()]);setAfter(d.after);
 }
 async function open(id:string,next=false){
  if(!next){setThread(undefined);setReply('');setPost(id)}
  const d=await call({action:'list',page,post:id,after:next?thread?.after:''});
  setThread({...d,items:next?[...(thread?.items||[]),...d.items]:d.items});
 }
 function submit(operation:string,comment='',multiple=false){
  const ids=multiple?batch:[post],send=operation==='send';
  if(!ids.length||!ids[0]||(send&&!message.trim()))return;
  const time=send&&when?new Date(when).toISOString():'';
  if(!confirm([pages.find(p=>p.id===page)?.name||page,'Trang '+page,ids.join(', '),comment?'Bình luận '+comment:'',send?message:({delete:'Xóa vĩnh viễn',hide:'Ẩn',unhide:'Hiện lại'} as Record<string,string>)[operation],send?attachment:'',time?'Xếp lịch từ '+when:'Thực hiện ngay trên Facebook?'].join('\n')))return;
  void act(async()=>{
   try{
    for(const pid of ids)await call({action:'submit',page,post:pid,operation,comment,when:time,message,attachment:send?attachment:'',id:crypto.randomUUID(),confirmed:true});
    if(send){setAttachment('');setMessage('');setWhen('');setReply('');setBatch([])}
    if(post&&!time)await open(post);
   }finally{await history()}
  },time?'Đã lên lịch.':'Đã thực hiện.')
 }
 const templates=records.filter(r=>r.kind==='template');
 const entries=thread?.items.filter(x=>!pending||(!x.own&&!x.replies.some(r=>r.own)&&!x.more))||[];
 return <main className="ops space-y-4">
 <header><h1 className="text-2xl font-bold">Bình luận &amp; Seeding</h1><p>Đăng và trả lời bằng Fanpage. Các quảng cáo cùng Post ID dùng chung một luồng.</p></header>
 {(busy||note)&&<p role="status" className="rounded-lg bg-amber-50 p-3">{busy?'Đang xử lý…':note}</p>}
 <fieldset className="space-y-4" disabled={busy}>
 <section className="pulse-panel space-y-3">
 <div className="pulse-tools"><select aria-label="Fanpage" value={page} onChange={e=>{const v=e.target.value;clear();setRecords([]);setPage(v);if(v)void act(()=>history(v))}}><option value="">Chọn Fanpage</option>{pages.map(p=><option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}</select>
 <button onClick={()=>{const id=prompt('Nhập ID Fanpage')?.trim();if(id&&/^\d+$/.test(id)){clear();setRecords([]);setPages(old=>old.some(p=>p.id===id)?old:[...old,{id,name:'Trang'}]);setPage(id);void act(()=>history(id))}}}>Nhập ID Trang</button>
 {ads&&<input placeholder="ID TKQC" value={account} onChange={e=>{clear();setAccount(e.target.value)}}/>}
 {page&&<button className="pulse-primary" onClick={()=>act(()=>['Kho mẫu','Lịch sử'].includes(tab)?history():load())}>{['Kho mẫu','Lịch sử'].includes(tab)?'Làm mới':'Tải bài viết'}</button>}</div>
 <div className="pulse-tools">{['Bài Fanpage','Bài quảng cáo','Kho mẫu','Lịch sử'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{if(t!==tab){clear();setTab(t)}}}>{t}</button>)}</div>
 </section>
 {page&&(tab==='Lịch sử'?<section className="pulse-panel space-y-3"><h2>Thao tác gần nhất</h2>
 {records.filter(r=>r.kind==='comment').map(r=><div key={r.ref} className="border-b pb-3"><b>{states[r.data.state]} · {r.data.post}</b><p>{new Date(r.data.when).toLocaleString('vi-VN')} · {r.data.operation} · {r.data.message}</p>
 {r.data.state==='queued'&&<button onClick={()=>confirm('Hủy lịch này?')&&act(async()=>{await call({action:'cancel',page,id:r.ref,confirmed:true});await history()})}>Hủy lịch</button>}</div>)}</section>:
 tab==='Kho mẫu'?<section className="pulse-panel space-y-3"><h2>Mẫu riêng theo Trang</h2>
 <div className="pulse-tools"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Tên mẫu / nhóm"/>
 <button disabled={!name.trim()||!message.trim()} onClick={()=>act(async()=>{await call({action:'template',page,name,message});await history();setMessage('');setName('')},'Đã lưu mẫu.')}>Lưu mẫu mới</button></div>
 <textarea className="w-full rounded-lg border p-3" rows={4} maxLength={3000} placeholder="Nội dung mẫu" value={message} onChange={e=>setMessage(e.target.value)}/>
 {templates.map(x=><div key={x.ref}><b>{x.data.name}</b><p>{x.data.message}</p><button onClick={()=>setMessage(x.data.message)}>Sao chép để chỉnh sửa</button></div>)}</section>:
 <><details className="pulse-panel"><summary>Chưa phản hồi · {inbox.length} bình luận trong {scanned} bài đã quét</summary>
 <p>Quét từng 10 bài trong danh sách, tối đa 50 bình luận đầu mỗi bài. Các luồng chưa đọc đủ phản hồi cần kiểm tra riêng.</p>
 <div className="pulse-tools"><button disabled={scanned>=posts.length} onClick={()=>act(scan)}>Quét nhóm bài tiếp theo</button><button onClick={()=>{setInbox([]);setScanned(0)}}>Đặt lại</button></div>
 {inbox.map(({post:pid,entry})=><button className="block border-b p-2 text-left" key={entry.id} onClick={()=>act(async()=>{await open(pid);setBatch([]);setReply(entry.id)})}>{pid} · {entry.author} · {entry.text} → Trả lời</button>)}</details>
 <div className="grid gap-4 xl:grid-cols-[1fr_1.45fr_1fr]">
 <section className="pulse-panel space-y-3"><h2>{posts.length} bài · Chọn {batch.length}</h2><input className="w-full rounded-lg border p-2" placeholder="Tìm bài, tên hoặc ID quảng cáo" value={query} onChange={e=>setQuery(e.target.value)}/>
 <div className="max-h-[65vh] overflow-auto">{posts.filter(p=>[p.id,p.title,...p.ads].join(' ').toLowerCase().includes(query.toLowerCase())).map(p=><div className={'flex items-start gap-2 border-b p-2 '+(post===p.id?'bg-teal-50':'')} key={p.id}>
 <input type="checkbox" aria-label={'Chọn '+p.id} checked={batch.includes(p.id)} disabled={!!reply} onChange={e=>setBatch(e.target.checked?[...batch,p.id]:batch.filter(x=>x!==p.id))}/>
 <button className="min-w-0 text-left" onClick={()=>act(()=>open(p.id))}><span className="line-clamp-2">{p.title||p.id}</span><p className="break-all">{p.id}</p>{p.ads.length>0&&<b>{p.ads.length} quảng cáo</b>}</button></div>)}</div>
 {after&&<button onClick={()=>act(()=>load(true))}>Tải thêm</button>}
 {!posts.length&&<p>Nhấn Tải bài viết. Chỉ hiển thị bài có Post ID thuộc Trang này.</p>}</section>
 <section className="pulse-panel space-y-3"><h2>Bình luận {thread?.count??''}</h2>
 {thread?<><a href={thread.url} target="_blank" rel="noreferrer">Mở bài gốc ↗</a><p className="line-clamp-4">{thread.title}</p>
 {thread.picture&&<img src={thread.picture} alt="Ảnh bài viết" className="max-h-44 rounded-lg" referrerPolicy="no-referrer"/>}
 {posts.find(p=>p.id===post)?.ads.map(x=><p key={x}>{x}</p>)}
 <div className="pulse-tools"><button aria-pressed={pending} onClick={()=>setPending(!pending)}>Chưa phản hồi</button><button onClick={()=>act(()=>open(post))}>Tải lại</button></div>
 <p>Kiểm tra trên bình luận đã tải của bài này. Luồng thiếu phản hồi được tách khỏi bộ lọc.</p>
 {entries.map(x=><article key={x.id} className="space-y-2 border-t pt-3"><b>{x.author||'Người dùng'} {x.hidden&&'· Đã ẩn'}</b><p>{x.text}</p>
 {x.replies.map((r,i)=><p key={i} className="ml-4 rounded-lg bg-slate-50 p-2">{r.name} · {r.text}</p>)}{x.more&&<p>Xem thêm phản hồi trên bài gốc.</p>}
 <div className="pulse-tools"><button onClick={()=>{setReply(x.id);setBatch([])}}>Trả lời</button>
 <select aria-label="Nhãn" value={records.find(r=>r.kind==='tag'&&r.ref===x.id)?.data.tag||''} onChange={e=>{const tag=e.target.value;void act(async()=>{await call({action:'tag',page,post,comment:x.id,tag});await history()})}}><option value="">Gắn nhãn</option>{['Hỏi giá','Đặt hàng','Tư vấn','Đã xử lý'].map(l=><option key={l}>{l}</option>)}</select>
 <button onClick={()=>submit(x.hidden?'unhide':'hide',x.id)}>{x.hidden?'Hiện':'Ẩn'}</button><button onClick={()=>submit('delete',x.id)}>Xóa</button></div></article>)}
 {thread.after&&<button onClick={()=>act(()=>open(post,true))}>Xem thêm</button>}</>:<p>Chọn bài viết để tải bình luận.</p>}</section>
 <section className="pulse-panel space-y-3"><h2>{reply?'Trả lời bình luận':'Đăng bằng Fanpage'}</h2>
 {reply&&<p>{thread?.items.find(x=>x.id===reply)?.text} <button onClick={()=>setReply('')}>Hủy trả lời</button></p>}
 <div className="pulse-tools"><select aria-label="Dùng mẫu" value="" onChange={e=>setMessage(e.target.value)}><option value="">Chọn mẫu</option>{templates.map(t=><option key={t.ref} value={t.data.message}>{t.data.name}</option>)}</select></div>
 <textarea className="w-full rounded-lg border p-3" rows={6} maxLength={3000} placeholder="Nội dung bình luận" value={message} onChange={e=>setMessage(e.target.value)}/>
 <input className="w-full rounded-lg border p-2" type="url" placeholder="URL ảnh công khai HTTPS (tùy chọn)" value={attachment} onChange={e=>setAttachment(e.target.value)}/>
 <p>{cron?'Lịch sớm nhất · xử lý ở lượt chạy hằng ngày khoảng 08h giờ Việt Nam kế tiếp':'Hẹn lịch cần cấu hình CRON_SECRET trên Vercel.'}</p>
 {cron&&<input className="max-w-full" type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/>}
 <div className="pulse-tools"><button disabled={!thread||!message.trim()} onClick={()=>submit('send',reply)}>Xem trước bài hiện tại</button>
 {!!batch.length&&<button disabled={!message.trim()} onClick={()=>submit('send','',true)}>Xem trước {batch.length} bài đã chọn</button>}</div></section>
 </div></>)}
 </fieldset></main>
}
