import Link from 'next/link';
const sources=[
 ['evaluation','/ad-accounts/evaluation','Meta'],
 ['import','/reports/import','Excel / CSV'],
 ['reports','/reports','Nội bộ'],
] as const;
export function WorkspaceTabs({active}:{active:typeof sources[number][0]}){
 return <nav aria-label="Nguồn báo cáo" className="pulse-tools mb-5">
  {sources.map(([id,href,label])=><Link key={id} href={href} aria-current={active===id?'page':undefined}
   >{label}</Link>)}
 </nav>
}
