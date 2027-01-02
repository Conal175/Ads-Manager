"use client";
import React,{useState,useEffect} from 'react';
import dynamic from 'next/dynamic';
const Monitor=dynamic(()=>import('./reports/Operations').then(m=>m.Operations));
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import type {AppRole} from '@/lib/auth/policy';
import {workspaceFor,visibleGroups} from '@/lib/workspace-nav';
import {PanelLeftClose,PanelLeftOpen,Plus,Package,ChartColumn,LayoutDashboard,Settings2,Film,BarChart3,Menu,X,Layers3,PanelsTopLeft,SlidersHorizontal,ListChecks,MessagesSquare} from 'lucide-react';

const icons={'/':LayoutDashboard,'/actions':ListChecks,'/launcher':Plus,'/ad-accounts':BarChart3,
 '/ad-accounts/rules':SlidersHorizontal,'/ad-accounts/evaluation':ChartColumn,'/creatives':Film,
 '/comments':MessagesSquare,'/pages':PanelsTopLeft,'/products':Package,'/assets':Settings2};
export function AppShell({children}:{children:React.ReactNode}){
 const pathname=usePathname();
 const monitor=pathname==='/actions'||pathname==='/ad-accounts/evaluation';
 const [session,verify]=useState({id:'',path:'',mounted:false});
 const positions=React.useRef<Record<string,number>>({});
 React.useLayoutEffect(()=>{
  if(monitor&&session.path===pathname)window.scrollTo(0,positions.current[pathname]||0);
  const save=()=>{if(monitor&&session.path===pathname)positions.current[pathname]=window.scrollY};
  window.addEventListener('scroll',save);return()=>window.removeEventListener('scroll',save)
 },[pathname,session.path,monitor]);
 const [compact,setCompact]=useState(false);
 useEffect(()=>{try{setCompact(localStorage.getItem('nav-compact')==='1')}catch{}},[]);
 function toggleMenu(){
  setCompact(!compact);
  try{localStorage.setItem('nav-compact',compact?'0':'1')}catch{}
 }
 const [mobileOpen,setMobileOpen]=useState(false);
 const [role,setRole]=useState<AppRole|null>(null);
 const [failed,setFailed]=useState(false);
 const current=workspaceFor(pathname);
 const standalone=['/login','/register','/no-access','/privacy-policy','/terms-of-service','/data-deletion'].includes(pathname)||pathname.startsWith('/auth/');
 useEffect(()=>{
  if(standalone){verify({id:'',path:'',mounted:false});return;}
  const abort=new AbortController();
  setFailed(false);
  fetch('/api/auth/me',{cache:'no-store',signal:abort.signal}).then(r=>r.ok?r.json():null).then(data=>{
   if(!abort.signal.aborted){verify(prev=>({id:data?.profile?.id||'',path:pathname,mounted:!!data?.profile?.id&&(monitor||prev.mounted&&prev.id===data.profile.id)}));setRole(data?.role??null);setFailed(!data?.role)}
  }).catch(()=>{if(!abort.signal.aborted){verify({id:"",path:"",mounted:false});setRole(null);setFailed(true)}});
  return ()=>abort.abort();
 },[pathname,standalone]);
 useEffect(()=>setMobileOpen(false),[pathname]);
 useEffect(()=>{
  if(!mobileOpen)return;
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobileOpen(false)};
  window.addEventListener('keydown',close);return ()=>window.removeEventListener('keydown',close);
 },[mobileOpen]);
 const launcher=pathname==='/launcher';
 if(standalone)return <>{children}</>;
 return <div className="min-h-screen lg:flex bg-[#f4f7f8]">
  <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
   <button type="button" aria-label="Mở menu" aria-expanded={mobileOpen} aria-controls="app-navigation" onClick={()=>setMobileOpen(true)} className="p-2"><Menu size={20}/></button>
   <span className="text-sm font-semibold">{current?.label}</span>
  </header>
  {mobileOpen&&<button type="button" aria-label="Đóng menu" className="fixed inset-0 z-[35] bg-slate-950/40 lg:hidden" onClick={()=>setMobileOpen(false)}/>}
  <aside id="app-navigation" className={`app-sidebar ${compact?"is-compact":""} fixed top-0 left-0 z-40 h-dvh w-60 max-w-[86vw] shrink-0 flex-col lg:sticky lg:flex ${mobileOpen?'flex':'hidden'}`}>
   <div className="flex items-center gap-3 px-5 py-5">
    <span className="brand-mark"><Layers3 size={20}/></span>
    <span className="font-bold tracking-tight text-slate-900">Ads Manager<span className="text-teal-600">.</span></span>
    <button type="button" className="ml-auto p-1 lg:hidden" aria-label="Đóng điều hướng" onClick={()=>setMobileOpen(false)}><X size={18}/></button>
   </div>
   <nav aria-label="Điều hướng chính" className="min-h-0 flex-1 overflow-y-auto px-3 pb-5">
    {failed&&<button className="p-3 text-sm text-teal-700" onClick={()=>location.reload()}>Tải lại menu</button>}
    {visibleGroups(role).map(({group,items})=><section key={group} aria-label={group} className="mb-4 space-y-1">
      <h2 className="px-3 py-1 text-[10px] font-bold uppercase tracking-[.14em] text-slate-500">{group}</h2>
      {items.map(item=>{
       const Icon=icons[item.href],active=current?.href===item.href;
       return <Link prefetch={false} title={item.label} aria-label={item.label} key={item.href} href={item.href} onNavigate={event=>{
         if(launcher && (active||!window.dispatchEvent(new Event('launcher:leave',{cancelable:true}))))event.preventDefault();
         setMobileOpen(false);
        }} aria-current={active?'page':undefined}
        className={`nav-entry ${active?'nav-entry-active':''}`}>
        <span className="nav-icon"><Icon size={17}/></span>
        <span className="text-[13px] font-semibold">{item.label}</span>
       </Link>
      })}
    </section>)}
   </nav>
   <button type="button" onClick={toggleMenu} aria-label={compact?'Mở rộng menu':'Thu gọn menu'} title={compact?'Mở rộng menu':'Thu gọn menu'} className="toggle-menu hidden lg:flex">
    {compact?<PanelLeftOpen size={18}/>:<><PanelLeftClose size={18}/> Thu gọn menu</>}
   </button>
  </aside>
  <main className={launcher?'min-w-0 flex-1 bg-[#f3f7f7]':'app-content min-w-0 flex-1'}>
   <div hidden={!monitor||session.path!==pathname} className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:p-8">
    {session.mounted&&<Monitor key={session.id+role} recommendations={pathname==='/actions'}/>}
   </div>
   {monitor?failed?<p>Không xác minh được phiên đăng nhập.</p>:null:launcher?children:<div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 lg:p-8">{children}</div>}
  </main>
 </div>
}

