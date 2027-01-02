export function Metrics({items}:{items:[string,string|number][]}){
 return <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
 {items.map(([label,value])=><div key={label} className="pulse-panel">
 <dt className="text-sm text-slate-500">{label}</dt>
 <dd className="mt-2 break-words text-xl font-bold tabular-nums text-teal-900">{value}</dd></div>)}
 </dl>
}
