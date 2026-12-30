'use client';
import {usePathname} from 'next/navigation';
import {useState,useEffect,useRef,type ReactNode} from 'react';
import {defaults,type Rule,validRule} from '@/lib/campaign-advice';
import type {Row} from '@/lib/meta-report';

export function Panel({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 const path=usePathname(),initial=useRef(path);
 useEffect(()=>{if(path!==initial.current)close()},[path,close]);
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=ref.current!;node.showModal();return()=>node.close()},[]);
 return <dialog className="sidepanel" ref={ref} aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
 <div className="panelbody"><header><strong>{title}</strong><button type="button" onClick={close} aria-label="Đóng">✕</button></header>{children}</div></dialog>
}
export function Popup({title,children,label=title}:{title:string;children:ReactNode;label?:string}){
 const [open,set]=useState(false);
 return <><button type="button" onClick={()=>set(true)}>{label}</button>{open&&<Panel title={title} close={()=>set(false)}>{children}<button className="pulse-primary" onClick={()=>set(false)}>Xong</button></Panel>}</>
}
const goals=['Hội thoại','Đăng ký','Mua hàng','Khách tiềm năng','Nhấp liên kết','Xem trang đích','Tương tác bài viết','ThruPlay','Xem 3 giây','Hiển thị','Tiếp cận','Thêm vào giỏ','Phản hồi đầu tiên'];
const fields={price:'Giá/KQ tối đa',ctr:'CTR liên kết tối thiểu (%)',cpc:'CPC tối đa',cpm:'CPM tối đa',reachCost:'Giá/1.000 người tiếp cận tối đa',frequency:'Tần suất tối đa',roas:'ROAS tối thiểu',zero:'Giới hạn chi khi có 0 kết quả',days:'Tuổi chiến dịch tối thiểu (ngày)',spend:'Chi tối thiểu',min:'Kết quả tối thiểu',margin:'Biên độ cảnh báo (%)'};
type Field=keyof typeof fields;
const keys=Object.keys(fields) as Field[];
export function Rules({rows,names,rules,save,close}:{rows:Row[];names:Record<string,string>;rules:Record<string,Rule>;save:(k:string,r?:Rule)=>Promise<void>;close:()=>void}){
 const [edit,set]=useState<string|null>(null),[msg,note]=useState(''),[busy,lock]=useState(false);
 const [added,add]=useState<Field[]>([]);
 const current=rules[edit||'']||defaults;
 function start(k:string){set(k);note('');add(keys.filter(f=>['price','min','margin','spend'].includes(f)||!!rules[k]?.[f]))}
 async function commit(k:string,r?:Rule){
 lock(true);try{await save(k,r);set(null);note('')}catch(e){note(e instanceof Error?e.message:'Không lưu được')}finally{lock(false)}
 }
 const [goal,unit,acct,sku]=JSON.parse(edit||'["Hội thoại","VND","",""]');
 return <Panel title="Quản lý quy tắc" close={close}>
 {msg&&<p role="alert">{msg}</p>}
 {edit===null?<><button className="pulse-primary" onClick={()=>start('')}>＋ Thêm quy tắc</button>
 <small>Ưu tiên tài khoản và sản phẩm, sau đó tài khoản, sản phẩm rồi mục tiêu chung. Khi không có quy tắc, dùng trung vị của ít nhất hai mẫu tương đồng.</small>
 {Object.entries(rules).map(([k,r])=><section key={k}><b>{r.name||JSON.parse(k)[0]} · {r.enabled===false?'Tắt':'Bật'}</b><p>{JSON.parse(k).filter(Boolean).join(' · ')}</p>
 <div className="pulse-tools"><button disabled={busy} onClick={()=>start(k)}>Sửa</button><button disabled={busy} onClick={()=>commit(k,{...r,enabled:r.enabled===false})}>{r.enabled===false?'Bật':'Tắt'}</button>
 <button disabled={busy} onClick={()=>{if(confirm('Xóa quy tắc '+(r.name||k)+'?'))void commit(k)}}>Xóa</button></div></section>)}</>:<form className="grid gap-4" onSubmit={e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 const k=edit||JSON.stringify([f.get('goal'),String(f.get('currency')).toUpperCase(),...(f.get('account')||f.get('sku')?[f.get('account'),f.get('sku')]:[])]);
 if(!edit&&rules[k])return note('Đã có quy tắc cho phạm vi này. Hãy chọn Sửa.');
 const r={...defaults,name:String(f.get('name')),enabled:f.has('enabled'),...Object.fromEntries(added.map(a=>[a,Number(f.get(a))]))};
 if(!validRule(r))return note('Kiểm tra giá trị và tỷ lệ đã nhập.');
 void commit(k,r)
 }}>
 <label>Tên quy tắc<input name="name" maxLength={80} defaultValue={current.name}/></label>
 <fieldset disabled={!!edit} className="grid grid-cols-2 gap-3">
 <label>Mục tiêu<select name="goal" defaultValue={goal}>{[...new Set([...goals,...rows.map(x=>x.objective),goal])].filter(x=>x&&x!=='Nhiều loại').map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Tiền tệ<input required pattern="[A-Za-z]{3}" name="currency" defaultValue={unit}/></label>
 <label>Tài khoản<select name="account" defaultValue={acct}><option value="">Tất cả</option>{[...new Set([...Object.keys(names),acct])].filter(Boolean).map(x=><option key={x} value={x}>{names[x]||x}</option>)}</select></label>
 <label>Sản phẩm<input name="sku" defaultValue={sku} list="rule-products" maxLength={80}/><datalist id="rule-products">{[...new Set(rows.map(x=>x.product))].map(x=><option key={x} value={x}/>)}</datalist></label></fieldset>
 <label><input name="enabled" type="checkbox" defaultChecked={current.enabled!==false}/> Áp dụng quy tắc</label>
 <small>Giá bằng 0 dùng trung vị. Các giới hạn bổ sung bằng 0 sẽ được bỏ qua. Biên độ áp dụng cho từng chỉ số.</small>
 {added.map(k=><div key={k} className="pulse-tools"><label className="flex-1">{fields[k]}<input type="number" name={k} min={k==='min'?1:0} max={['ctr','margin'].includes(k)?100:1e12} required step={['days','min'].includes(k)?1:'any'} defaultValue={current[k]||0}/></label>
 {!['min','margin'].includes(k)&&<button type="button" onClick={()=>add(added.filter(x=>x!==k))}>Bỏ</button>}</div>)}
 <select value="" onChange={e=>add([...added,e.target.value as Field])}><option value="" disabled>＋ Thêm điều kiện</option>{keys.filter(k=>!added.includes(k)).map(k=><option key={k} value={k}>{fields[k]}</option>)}</select>
 <div className="pulse-tools"><button type="button" onClick={()=>set(null)}>Quay lại</button><button disabled={busy} className="pulse-primary">Lưu quy tắc</button></div></form>}
 </Panel>
}
export function Ranges({values,change}:{values:Record<string,string>;change:(v:Record<string,string>)=>void}){
 return <>{Object.entries({spend:'Chi tiêu',results:'Kết quả',value:'Giá/KQ',ctr:'CTR (%)',cpc:'CPC',cpm:'CPM'}).map(([k,label])=><label key={k}>{label}<span className="grid grid-cols-2 gap-2">{['a','b'].map((p,i)=><input key={p} type="number" min={0} placeholder={i?'Đến':'Từ'} value={values[p+k]||''} onChange={e=>change({...values,[p+k]:e.target.value})}/>)}</span></label>)}</>
}
