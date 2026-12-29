'use client';
import {useId,useState} from 'react';
import {Check,ChevronsUpDown,Search} from 'lucide-react';
import {resourceOptions,type Option} from '@/lib/resource-options';

export function ResourceSelect({label,items,value,onSelect,manual=false,disabled=false}:{
 label:string;items:Option[];value:string;onSelect:(id:string)=>void;manual?:boolean;disabled?:boolean
}){
 const uid=useId();
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [cursor,setCursor]=useState(0);
 const list=resourceOptions(items,query,manual);
 const selected=items.find(x=>x.id===value);
 const index=Math.min(cursor,list.length-1);
 const expanded=open&&!disabled;
 function close(){setOpen(false);setQuery('');setCursor(0)}
 function select(item?:Option){if(!item||disabled)return;close();if(item.id!==value)onSelect(item.id)}
 return <div className="relative min-w-0 w-full sm:w-80">
  <label htmlFor={uid} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
  <div className="relative">
   <Search size={16} className="pointer-events-none absolute top-3 left-3 text-slate-400"/>
   <input id={uid} role="combobox" aria-expanded={expanded} aria-controls={uid+'-list'} aria-autocomplete="list"
    aria-activedescendant={expanded&&index>=0?uid+'-'+index:undefined} autoComplete="off" disabled={disabled}
    className="h-10 w-full truncate rounded-lg border border-slate-300 pl-9 pr-8 text-sm disabled:opacity-60"
    placeholder="Tìm theo tên hoặc ID" value={expanded?query:selected&&selected.name!==value?selected.name+' · '+value:value}
    onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onBlur={close}
    onChange={e=>{setQuery(e.target.value);setCursor(0);setOpen(true)}}
    onKeyDown={e=>{
     if(e.key==='Escape'){close();e.currentTarget.blur()}
     if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();setOpen(true);
      const next=expanded?Math.min(list.length-1,Math.max(0,index+(e.key==='ArrowDown'?1:-1))):0;
      setCursor(Math.max(0,next));document.getElementById(uid+'-'+next)?.scrollIntoView({block:'nearest'});
     }
     if(e.key==='Enter'&&expanded){e.preventDefault();select(list[index]);e.currentTarget.blur()}
    }}/>
   <ChevronsUpDown size={16} className="pointer-events-none absolute right-2 top-3 text-slate-400"/>
  </div>
  <ul hidden={!expanded} role="listbox" id={uid+'-list'} aria-label={label} className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
   {expanded&&list.map((item,i)=><li role="option" key={item.id} id={uid+'-'+i} aria-selected={item.id===value}
    onMouseDown={e=>e.preventDefault()} onClick={()=>select(item)}
    className={`flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-teal-50 ${i===index?'bg-slate-100':''}`}>
    <span className="break-all">{item.name}{item.name!==item.id&&<small className="block text-slate-500">{item.id}</small>}</span>
    {item.id===value&&<Check size={16} className="shrink-0 text-teal-700"/>}
   </li>)}
   {!list.length&&<li className="p-3 text-sm text-slate-500">Không tìm thấy. {manual?'Nhập ID đầy đủ để chọn.':'Kiểm tra quyền truy cập.'}</li>}
  </ul>
 </div>
}
