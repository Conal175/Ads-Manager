import Link from 'next/link';
const sources=[
 ['evaluation','/ad-accounts/evaluation','Meta'],
 ['import','/reports/import','Excel / CSV'],
 ['reports','/reports','Nội bộ'],
] as const;
export function WorkspaceTabs({active}:{active:typeof sources[number][0]}){
 return <nav aria-label="Nguồn báo cáo" className="mb-5 flex gap-5 overflow-x-auto border-b border-slate-200">
  {sources.map(([id,href,label])=><Link key={id} href={href} aria-current={active===id?'page':undefined}
   className={`whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-semibold ${active===id?'border-teal-700 text-teal-800':'border-transparent text-slate-500 hover:text-teal-700'}`}>{label}</Link>)}
 </nav>
}
