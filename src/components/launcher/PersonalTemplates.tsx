'use client';
import {GoalSettings,ActionButton} from './GoalSettings';
import {destinations} from '@/lib/launcher-options';
import {restoreLauncherSettings} from '@/lib/launcher-settings';
import {useRef,useState,useEffect} from 'react';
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
    await request({action,name:item?.name||name.trim(),id:item?.id,version:item?.updated_at,config:action==='save'?personalTemplate({...payload,templateScope:item?item.config.templateScope:scope}):undefined});
    setName('');setQuery('');setNote(action==='save'?'Đã lưu cấu hình riêng.':'Đã xóa mẫu.');
   }
   {const list=await request({action:'list'});setItems(list.items);pin(list.items.find((x:{pinned:boolean})=>x.pinned)?.id||'')}
  }catch(e){setNote(e instanceof Error?e.message:'Không thể tải cấu hình.')}
  finally{setBusy(false)}
 }
 const [editing,setEditing]=useState<Item|null>(null);
 const [favorite,pin]=useState('');
 function begin(item:Item,copy=false){
  setNote('');
  setEditing({...item,id:copy?'':item.id,name:copy?(item.name+' · Bản sao').slice(0,100):item.name,config:{...item.config,advancedSettings:restoreLauncherSettings(item.config.advancedSettings)}});
 }
 async function saveEdit(){
  if(!editing||busy)return;
  setBusy(true);
  try{
   await request({action:'save',name:editing.name.trim(),id:editing.id||undefined,version:editing.id?editing.updated_at:undefined,config:editing.config});
   setEditing(null);setQuery('');setNote('Đã lưu mẫu riêng.');
   {const list=await request({action:'list'});setItems(list.items);pin(list.items.find((x:{pinned:boolean})=>x.pinned)?.id||'')}
  }catch(e){setNote(e instanceof Error?e.message:'Không lưu được mẫu.')}finally{setBusy(false)}
 }
 const visible=items.slice().sort((a,b)=>Number(b.id===favorite)-Number(a.id===favorite)).filter(x=>(x.name+' '+x.config.productCode).toLowerCase().includes(query.toLowerCase()));
 return <><button type="button" disabled={disabled} onClick={()=>{setEditing(null);ref.current?.showModal();setQuery('');void run('list')}} className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-teal-800"><Bookmark size={16}/>Cấu hình của tôi</button>
 <dialog ref={ref} className="m-auto max-h-[85dvh] w-[min(94vw,660px)] overflow-auto rounded-2xl bg-white p-5 text-sm shadow-xl backdrop:bg-slate-950/40">
 <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Cấu hình của tôi</h2><button type="button" onClick={()=>ref.current?.close()}>Đóng</button></div>
 {editing?(()=>{
 const c=editing.config,s=c.advancedSettings;
 const patch=(v:Partial<Config>)=>setEditing({...editing,config:{...c,...v}});
 const settings=(v:Partial<typeof s>)=>patch({advancedSettings:{...s,...v}});
 return <section className="quick-card my-3">
 <div className="quick-grid">
 <label>Tên mẫu<input value={editing.name} maxLength={100} onChange={e=>setEditing({...editing,name:e.target.value})}/></label>
 <label>Sản phẩm · {c.productCode}<small>Trang {c.pageMetaId||'—'} · {c.adAccountIds.length} tài khoản</small></label>
 <GoalSettings objective={c.objective} s={s} update={(next,objective,ctaType)=>patch({advancedSettings:next,objective,ctaType:ctaType||c.ctaType,metaResources:c.metaResources.filter(r=>r.kind==='audiences'||next.destinationType==='messaging')})}/>
 <label>Ngân sách<select value={s.budgetLevel} onChange={e=>settings({budgetLevel:e.target.value,budgetType:'daily',groupPeriod:'daily'})}><option value="adset">Nhóm (ABO)</option><option value="campaign">Chiến dịch (CBO)</option></select></label>
 <label>VNĐ / ngày<input type="number" min="1" value={s.budgetLevel==='campaign'?s.budgetAmount:c.dailyBudget} onChange={e=>s.budgetLevel==='campaign'?settings({budgetAmount:e.target.value,budgetType:'daily'}):patch({dailyBudget:Number(e.target.value),advancedSettings:{...s,groupPeriod:'daily'}})}/></label>
 <ActionButton destination={s.destinationType} objective={c.objective} value={c.ctaType} onChange={ctaType=>patch({ctaType})}/>
 {s.destinationType==='website'&&<><label>Website<input value={s.destinationUrl} onChange={e=>settings({destinationUrl:e.target.value})}/></label>{s.optimization==='Lượt chuyển đổi'&&<><label>ID Pixel<input value={s.pixelOrDatasetId} onChange={e=>settings({pixelOrDatasetId:e.target.value})}/></label><label>Sự kiện<select value={s.conversionEvent} onChange={e=>settings({conversionEvent:e.target.value})}>{['Purchase','CompleteRegistration','Lead','AddToCart','ViewContent','InitiateCheckout'].map(v=><option key={v}>{v}</option>)}</select></label></>}</>}
 {(c.templateScope==='all'||c.templateScope==='item')&&<><label>Nội dung<textarea value={c.primaryText||''} onChange={e=>patch({primaryText:e.target.value})}/></label><label>Tiêu đề<input value={c.headline||''} onChange={e=>patch({headline:e.target.value})}/></label></>}
 </div><small>Để đổi tài khoản, Trang, đối tượng hoặc luồng chào, dùng mẫu rồi cập nhật từ bản đang soạn.</small>
 <p role="status">{note}</p><div className="flex gap-4"><button type="button" disabled={busy} onClick={()=>setEditing(null)}>Quay lại</button><button type="button" className="rounded-lg bg-teal-700 px-4 py-2 text-white" disabled={busy||!editing.name.trim()||!c.productCode} onClick={saveEdit}>Lưu mẫu</button></div></section>
 })():<>
 <p className="my-3 text-slate-600">Lưu riêng TKQC, Trang, ngân sách, đối tượng và cài đặt chuyển đổi. Khi dùng lại, hãy chọn nội dung và lịch mới. Kiểm tra lại quyền trên Meta.</p>
 <div className="flex flex-wrap gap-2 rounded-xl bg-teal-50 p-3">
 <button type="button" disabled={busy||!config.productCode} onClick={()=>begin({id:'',name:'',updated_at:'',config})}>＋ Tạo mẫu mới</button>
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
   <p>{c.productCode} · {destinations[s.destinationType]||s.destinationType} · {s.optimization} · {Number(budget||0).toLocaleString('vi-VN')} ₫ {s.budgetLevel==='campaign'?s.budgetType==='lifetime'?'trọn đời':'/ ngày':s.groupPeriod==='lifetime'?'trọn đời':'/ ngày'}</p>
   <p className="text-xs text-slate-500">TKQC {c.adAccountIds.join(', ')||'—'} · Trang {c.pageMetaId||'—'} · {new Date(item.updated_at).toLocaleDateString('vi-VN')}</p>
   <div className="flex flex-wrap items-center gap-4">
   <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-white" disabled={busy||disabled} onClick={()=>{if(confirm('Áp dụng mẫu '+item.name+'? Kiểm tra lại tài khoản, media và lịch chạy.')){apply(c,item.name);ref.current?.close()}}}>Dùng lại</button>
   <button type="button" disabled={busy} onClick={()=>begin(item)}>Sửa</button>
   <button type="button" disabled={busy} onClick={()=>begin(item,true)}>Nhân bản</button>
   {(!c.templateScope||c.templateScope==='all')&&<button type="button" disabled={busy} onClick={async()=>{const id=favorite===item.id?'':item.id;try{await request({action:'pin',id});pin(id);setNote(id?'Mẫu mặc định trên mọi máy':'Đã bỏ mặc định')}catch{setNote('Không lưu được mặc định')}}}>{favorite===item.id?'★ Bỏ mặc định':'☆ Đặt mặc định'}</button>}
   <button type="button" disabled={busy||!config.productCode} onClick={()=>run('save',item)}>Cập nhật từ bản đang soạn</button>
   <button type="button" disabled={busy} className="ml-auto text-red-700" onClick={()=>run('remove',item)}>Xóa</button></div></div>
 })}
 </>}</dialog></>;
}
