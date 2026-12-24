'use client';
import Link from 'next/link';
export function WorkspaceTabs({active}:{active:'overview'|'meta'|'reports'|'evaluation'|'rules'|'launcher'}) {
 const style=(selected:boolean)=>`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${selected?'bg-teal-700 text-white shadow-sm':'text-slate-600 hover:bg-teal-50 hover:text-teal-800'}`;
 return <nav aria-label="Quảng cáo và báo cáo" className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5"><Link href="/ad-accounts/evaluation" aria-current={active==='evaluation'||active==='overview'?'page':undefined} className={style(active==='evaluation'||active==='overview')}>Báo cáo & đánh giá</Link><Link href="/ad-accounts" aria-current={active==='meta'?'page':undefined} className={style(active==='meta')}>Quản lý quảng cáo</Link><Link href="/ad-accounts/rules" aria-current={active==='rules'?'page':undefined} className={style(active==='rules')}>Quy tắc mục tiêu</Link><Link href="/launcher" aria-current={active==='launcher'?'page':undefined} className={style(active==='launcher')}>Chuẩn bị quảng cáo</Link></nav>;
}
