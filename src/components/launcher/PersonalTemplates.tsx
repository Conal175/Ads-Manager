'use client';
import {useRef,useState} from 'react';
import {Bookmark} from 'lucide-react';
import {personalTemplate} from '@/lib/personal-template';
type Config=ReturnType<typeof personalTemplate>;
type Item={id:string;name:string;config:Config;updated_at:string};
export function PersonalTemplates({payload,apply,disabled}:{payload:Record<string,unknown>;apply:(c:Config,name:string)=>void;disabled:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 const [items,setItems]=useState<Item[]>([]),[query,setQuery]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const [scope,selectScope]=useState('setup');
 const config=personalTemplate({...payload,templateScope:scope});
 const labels:Record<string,string>={setup:'Cấu hình chung',campaign:'Chiến dịch',group:'Nhóm',item:'Nội dung bài',all:'Cấu hình và nội dung'};
 async function request(data:object){
  const res=await fetch('/api/launcher/templates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const json=await res.json();if(!res.ok)throw Error(json.error);return json;
 }
 async function run(action:'save'|'remove'|'list',item?:Item){
  if(busy)return;
  if(item&&!confirm((action==='save'?'Thay bằng cấu hình đang soạn cho mẫu ':'Xóa mẫu ')+item.name+'?'))return;
  setBusy(true);setNote('');
  try{
   if(action!=='list'){
    await request({action,name:item?.name||name.trim(),id:item?.id,version:item?.updated_at,config:action==='save'?config:undefined});
    setName('');setQuery('');setNote(action==='save'?'Đã lưu cấu hình riêng.':'Đã xóa mẫu.');
   }
   setItems((await request({action:'list'})).items);
  }catch(e){setNote(e instanceof Error?e.message:'Không thể tải cấu hình.')}
  finally{setBusy(false)}
 }
 const visible=items.filter(x=>(x.name+' '+x.config.productCode).toLowerCase().includes(query.toLowerCase()));
 return <><button type="button" disabled={disabled} onClick={()=>{ref.current?.showModal();setQuery('');void run('list')}} className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-teal-800"><Bookmark size={16}/>Cấu hình của tôi</button>
 <dialog ref={ref} className="m-auto max-h-[85dvh] w-[min(94vw,660px)] overflow-auto rounded-2xl bg-white p-5 text-sm shadow-xl backdrop:bg-slate-950/40">
 <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Cấu hình của tôi</h2><button type="button" onClick={()=>ref.current?.close()}>Đóng</button></div>
 <p className="my-3 text-slate-600">Lưu riêng TKQC, Trang, ngân sách, đối tượng và cài đặt chuyển đổi. Khi dùng lại, hãy chọn nội dung và lịch mới. Kiểm tra lại quyền trên Meta.</p>
 <div className="flex flex-wrap gap-2 rounded-xl bg-teal-50 p-3">
 <select aria-label="Phạm vi mẫu" value={scope} onChange={e=>selectScope(e.target.value)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <input className="min-w-0 flex-1 rounded-lg border bg-white px-3" aria-label="Tên cấu hình" placeholder="Ví dụ GI · Website · 100K" value={name} maxLength={100} onChange={e=>setName(e.target.value)}/>
 <button type="button" className="rounded-lg bg-teal-700 px-3 py-2 text-white disabled:opacity-50" disabled={busy||!name.trim()||!config.productCode} onClick={()=>run('save')}>Lưu cấu hình hiện tại</button></div>
 {!config.productCode&&<p>Chọn sản phẩm trước khi lưu.</p>}
 <p role="status" className="my-2">{busy?'Đang xử lý…':note}</p>
 <input type="search" aria-label="Tìm cấu hình" placeholder="Tìm tên hoặc mã sản phẩm" className="w-full rounded-lg border p-2" value={query} onChange={e=>setQuery(e.target.value)}/>
 {!busy&&!visible.length&&<p className="py-5 text-center text-slate-500">{query?'Không tìm thấy mẫu.':'Chưa có cấu hình riêng.'}</p>}
 {visible.map(item=>{
  const c=item.config,s=c.advancedSettings;
  const budget=s.budgetLevel==='campaign'?s.budgetAmount:s.groupPeriod==='lifetime'?s.groupTotal:c.dailyBudget;
  return <div key={item.id} className="space-y-2 border-b py-4"><strong>{item.name}</strong> · {labels[c.templateScope||"setup"]}
   <p>{c.productCode} · {s.destinationType} · {Number(budget||0).toLocaleString('vi-VN')} ₫ {s.budgetLevel==='campaign'?s.budgetType==='lifetime'?'trọn đời':'/ ngày':s.groupPeriod==='lifetime'?'trọn đời':'/ ngày'}</p>
   <p className="text-xs text-slate-500">TKQC {c.adAccountIds.join(', ')||'—'} · Trang {c.pageMetaId||'—'} · {new Date(item.updated_at).toLocaleDateString('vi-VN')}</p>
   <div className="flex flex-wrap items-center gap-4">
   <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-white" disabled={busy||disabled} onClick={()=>{if(confirm('Áp dụng mẫu '+item.name+'? Kiểm tra lại tài khoản, media và lịch chạy.')){apply(c,item.name);ref.current?.close()}}}>Dùng lại</button>
   <button type="button" disabled={busy||!config.productCode} onClick={()=>run('save',item)}>Cập nhật từ bản đang soạn</button>
   <button type="button" disabled={busy} className="ml-auto text-red-700" onClick={()=>run('remove',item)}>Xóa</button></div></div>
 })}
 </dialog></>;
}
