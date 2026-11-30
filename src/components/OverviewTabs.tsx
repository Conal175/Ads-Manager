'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
export function OverviewTabs({active}:{active:'dashboard'|'actions'}){
 const [admin,setAdmin]=useState(false);
 useEffect(()=>{let active=true;fetch('/api/auth/me',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(active)setAdmin(d?.role==='admin');}).catch(()=>{});return()=>{active=false;};},[]);
 const style=(selected:boolean)=>`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold ${selected?'bg-teal-700 text-white':'text-slate-600 hover:bg-teal-50 hover:text-teal-800'}`;
 return <nav aria-label="Tổng quan" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5">{admin&&<Link href="/" aria-current={active==='dashboard'?'page':undefined} className={style(active==='dashboard')}>Tổng quan hệ thống</Link>}<Link href="/actions" aria-current={active==='actions'?'page':undefined} className={style(active==='actions')}>Đề xuất</Link></nav>;
}
