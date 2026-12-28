'use client';
import {useEffect,useRef,useState} from 'react';
import {readLauncherCache,writeLauncherCache} from '@/lib/launcher-meta-cache';
export type LauncherAccount={metaId:string;name:string;accountStatus:number|null};
export type LauncherPage={metaId:string;name:string};
/** The endpoints enforce the caller's role and account grants. No Meta write is made. */
export function LiveMetaSources({onAccounts,onPages}:{onAccounts:(items:LauncherAccount[],restored?:boolean)=>void;onPages:(items:LauncherPage[],restored?:boolean)=>void}){
 const [checking,setChecking]=useState(true);
 const [busy,setBusy]=useState<'accounts'|'pages'|null>(null),[message,setMessage]=useState('');
 const request=useRef<AbortController|null>(null), identity=useRef<{id:string;admin:boolean}|null>(null), callbacks=useRef({onAccounts,onPages}); callbacks.current={onAccounts,onPages};
 useEffect(()=>{const c=new AbortController(); let active=true;
  async function restore(){try{const [meRes,grantsRes]=await Promise.all([fetch('/api/auth/me',{cache:'no-store',signal:c.signal}),fetch('/api/meta/ad-management',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'grants'}),cache:'no-store',signal:c.signal})]);if(!meRes.ok||!grantsRes.ok)throw Error('Không xác minh được quyền để khôi phục danh sách.');const me=await meRes.json(),grants=await grantsRes.json();if(!active||typeof me.profile?.id!=='string')return;const id=me.profile.id,admin=grants.admin===true;identity.current={id,admin};
   const accounts=readLauncherCache<{items:LauncherAccount[];message:string}>(sessionStorage,id,'accounts');const pages=admin?readLauncherCache<{items:LauncherPage[];message:string}>(sessionStorage,id,'pages'):null;
   if(admin&&accounts&&Array.isArray(accounts.data.items)){callbacks.current.onAccounts(accounts.data.items,true);setMessage(`Tài khoản lưu tạm lúc ${new Date(accounts.savedAt).toLocaleString('vi-VN')}. ${accounts.data.message}`);}
   else if(!admin&&Array.isArray(grants.grants)){const items=grants.grants.filter((g:{account_id:string})=>/^\d{1,30}$/.test(g.account_id)).map((g:{account_id:string;can_manage:boolean})=>({metaId:g.account_id,name:`Tài khoản ${g.account_id} (${g.can_manage?'được cấp quyền quản lý':'chỉ xem'})`,accountStatus:null}));callbacks.current.onAccounts(items,true);}
   if(pages&&Array.isArray(pages.data.items)){callbacks.current.onPages(pages.data.items,true);setMessage(prev=>`${prev} Fanpage lưu tạm lúc ${new Date(pages.savedAt).toLocaleString('vi-VN')}. ${pages.data.message}`);}
  }catch(e){if(active&&!c.signal.aborted)setMessage(e instanceof Error?e.message:'Không thể khôi phục danh sách.');}finally{if(active)setChecking(false);}}
  void restore();return()=>{active=false;c.abort();request.current?.abort();};},[]);
 async function post(path:string,body:object,signal:AbortSignal){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(typeof data.error==='string'?data.error:'Không tải được danh sách.');return data;}
 async function load(kind:'accounts'|'pages'){
  if(busy||checking)return;const c=new AbortController();request.current=c;setBusy(kind);setMessage('');
  try{
   if(kind==='accounts'){
    const grants=await post('/api/meta/ad-management',{action:'grants'},c.signal);
    if(grants.admin){const data=await post('/api/meta/ad-management',{action:'accounts'},c.signal);if(!c.signal.aborted){const items=data.accounts.map((a:{id:string;name:string})=>({metaId:a.id,name:a.name,accountStatus:null}));const msg=`Đã đọc ${data.accounts.length} tài khoản từ Meta.${data.more?' Chỉ có 100 tài khoản đầu; còn tài khoản khác.':''} Trạng thái và quyền tạo chưa xác minh.`;onAccounts(items);setMessage(msg);if(identity.current?.admin)writeLauncherCache(sessionStorage,identity.current.id,'accounts',{items,message:msg});}}
    else {const items=(grants.grants as {account_id:string;can_manage:boolean}[]).filter(g=>/^\d{1,30}$/.test(g.account_id)).map(g=>({metaId:g.account_id,name:`Tài khoản ${g.account_id} (${g.can_manage?'được cấp quyền quản lý':'chỉ xem'})`,accountStatus:null}));if(!c.signal.aborted){onAccounts(items);setMessage(`Đã đọc ${items.length} tài khoản được cấp trong ứng dụng; chưa xác minh quyền và trạng thái trên Meta.`);}}
   }else{
    const data=await post('/api/meta/pages',{action:'pages'},c.signal);if(!c.signal.aborted){const items=data.pages.map((p:{id:string;name:string})=>({metaId:p.id,name:p.name}));const msg=`Đã đọc ${data.pages.length} Trang từ Meta.${data.more?' Danh sách còn trang chưa tải.':''}${data.unavailable?' Một số Trang không đọc được token.':''} Chưa xác minh quyền dùng Trang để chạy quảng cáo.`;onPages(items);setMessage(msg);if(identity.current?.admin)writeLauncherCache(sessionStorage,identity.current.id,'pages',{items,message:msg});}
   }
  }catch(e){if(!c.signal.aborted)setMessage(e instanceof Error?e.message:'Không tải được danh sách.');}finally{if(!c.signal.aborted)setBusy(null);}
 }
 return <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-sm"><div className="flex flex-wrap items-center gap-2"><button type="button" disabled={!!busy||checking} onClick={()=>load('accounts')} className="rounded-lg border border-blue-200 bg-white px-3 py-2 font-semibold text-blue-800 disabled:opacity-50">{busy==='accounts'?'Đang tải…':'Tải tài khoản'}</button><button type="button" disabled={!!busy||checking} onClick={()=>load('pages')} className="rounded-lg border border-blue-200 bg-white px-3 py-2 font-semibold text-blue-800 disabled:opacity-50">{busy==='pages'?'Đang tải…':'Tải Fanpage'}</button></div>{message&&<p role="status" className="mt-2 text-sm text-slate-700">{message}</p>}<p className="mt-2 text-xs text-slate-600">Danh sách lưu tạm tối đa 30 phút trong tab này, sau khi kiểm tra quyền ứng dụng; có thể đã cũ. Nhấn nút tải để làm mới. Không lưu token hoặc thay đổi Meta; không xác nhận quyền tạo quảng cáo.</p></section>;
}
