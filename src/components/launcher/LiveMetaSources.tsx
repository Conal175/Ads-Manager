'use client';
import {useEffect,useRef,useState} from 'react';
export type LauncherAccount={metaId:string;name:string;accountStatus:number|null};
export type LauncherPage={metaId:string;name:string};
/** The endpoints enforce the caller's role and account grants. No Meta write is made. */
export function LiveMetaSources({onAccounts,onPages}:{onAccounts:(items:LauncherAccount[])=>void;onPages:(items:LauncherPage[])=>void}){
 const [busy,setBusy]=useState<'accounts'|'pages'|null>(null),[message,setMessage]=useState('');
 const request=useRef<AbortController|null>(null);useEffect(()=>()=>request.current?.abort(),[]);
 async function post(path:string,body:object,signal:AbortSignal){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(typeof data.error==='string'?data.error:'Không tải được danh sách.');return data;}
 async function load(kind:'accounts'|'pages'){
  if(busy)return;const c=new AbortController();request.current=c;setBusy(kind);setMessage('');
  try{
   if(kind==='accounts'){
    const grants=await post('/api/meta/ad-management',{action:'grants'},c.signal);
    if(grants.admin){const data=await post('/api/meta/ad-management',{action:'accounts'},c.signal);if(!c.signal.aborted){onAccounts(data.accounts.map((a:{id:string;name:string})=>({metaId:a.id,name:a.name,accountStatus:null})));setMessage(`Đã đọc ${data.accounts.length} tài khoản từ Meta.${data.more?' Chỉ có 100 tài khoản đầu; còn tài khoản khác.':''} Trạng thái và quyền tạo chưa xác minh.`);}}
    else {const items=(grants.grants as {account_id:string;can_manage:boolean}[]).filter(g=>/^\d{1,30}$/.test(g.account_id)).map(g=>({metaId:g.account_id,name:`Tài khoản ${g.account_id} (${g.can_manage?'được cấp quyền quản lý':'chỉ xem'})`,accountStatus:null}));if(!c.signal.aborted){onAccounts(items);setMessage(`Đã đọc ${items.length} tài khoản được cấp trong ứng dụng; chưa xác minh quyền và trạng thái trên Meta.`);}}
   }else{
    const data=await post('/api/meta/pages',{action:'pages'},c.signal);if(!c.signal.aborted){onPages(data.pages.map((p:{id:string;name:string})=>({metaId:p.id,name:p.name})));setMessage(`Đã đọc ${data.pages.length} Trang từ Meta.${data.more?' Danh sách còn trang chưa tải.':''}${data.unavailable?' Một số Trang không đọc được token.':''} Chưa xác minh quyền dùng Trang để chạy quảng cáo.`);}
   }
  }catch(e){if(!c.signal.aborted)setMessage(e instanceof Error?e.message:'Không tải được danh sách.');}finally{if(!c.signal.aborted)setBusy(null);}
 }
 return <section className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm"><h2 className="font-semibold">Đọc tài khoản và Trang cho bản nháp</h2><p>Đọc theo yêu cầu, không lưu hoặc thay đổi Meta. Tải Trang và liệt kê tài khoản Meta cần quyền quản trị; người vận hành chỉ thấy tài khoản được cấp trong ứng dụng.</p><div className="flex flex-wrap gap-2"><button type="button" disabled={!!busy} onClick={()=>load('accounts')} className="rounded border bg-white px-3 py-2 disabled:opacity-50">{busy==='accounts'?'Đang tải…':'Tải tài khoản'}</button><button type="button" disabled={!!busy} onClick={()=>load('pages')} className="rounded border bg-white px-3 py-2 disabled:opacity-50">{busy==='pages'?'Đang tải…':'Tải Fanpage'}</button></div>{message&&<p role="status">{message}</p>}<p className="text-xs">Chọn ở phần bên dưới. Danh sách chỉ phục vụ chuẩn bị nháp, không đảm bảo tài khoản hoặc Trang có thể tạo quảng cáo.</p></section>;
}
