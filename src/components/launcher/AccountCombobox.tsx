'use client';
import {useId,useState} from 'react';
import {filterLauncherAccounts} from '@/lib/launcher-account-search';
import type {LauncherAccount} from './LiveMetaSources';

/** Text is only a search; an account ID is set only when a list item is chosen. */
export function AccountCombobox({accounts,value,onChange}:{accounts:LauncherAccount[];value:string;onChange:(id:string)=>void}){
 const id=useId();const [open,setOpen]=useState(false),[editing,setEditing]=useState(false),[text,setText]=useState(''),[active,setActive]=useState(-1);
 const [currency,setCurrency]=useState(''),[status,setStatus]=useState('');
 const selected=accounts.find(a=>a.metaId===value);
 const display=selected?`${selected.name} · ${selected.metaId}`:value?`${value} (không có trong danh sách)`:'';
 const input=value?display:editing?text:display;
 const matches=filterLauncherAccounts(accounts,editing?text:'',{currency,status});
 const highlighted=active>=0&&active<matches.length?active:-1;
 function choose(account:LauncherAccount){setText('');setEditing(false);setOpen(false);setActive(-1);onChange(account.metaId);}
 return <div className="relative">
  <div className="mb-2 flex flex-wrap gap-2"><label className="text-xs text-slate-600">Tiền tệ (dữ liệu lưu)<select value={currency} onChange={e=>{setCurrency(e.target.value);setActive(-1);}} className="ml-1 rounded border bg-white p-1"><option value="">Tất cả</option><option value="vnd">VND</option><option value="other">Khác VND</option><option value="unknown">Chưa rõ</option></select></label><label className="text-xs text-slate-600">Trạng thái (dữ liệu lưu)<select value={status} onChange={e=>{setStatus(e.target.value);setActive(-1);}} className="ml-1 rounded border bg-white p-1"><option value="">Tất cả</option><option value="active">Hoạt động</option><option value="other">Trạng thái khác</option><option value="unknown">Chưa rõ</option></select></label></div>
  <input id="draft-account" type="text" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open&&highlighted>=0?`${id}-option-${highlighted}`:undefined} value={input} placeholder="Gõ tên hoặc ID để tìm và chọn tài khoản" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
   onFocus={()=>{setOpen(true);setActive(-1);}} onBlur={()=>{setOpen(false);setActive(-1);}} onChange={e=>{setText(e.target.value);setEditing(true);setOpen(true);setActive(-1);if(value)onChange('');}}
   onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);setActive(i=>Math.min(i+1,matches.length-1));}else if(e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(i=>i<0?matches.length-1:Math.max(0,i-1));}else if(e.key==='Enter'&&open&&highlighted>=0){e.preventDefault();choose(matches[highlighted]);}else if(e.key==='Escape'){setOpen(false);setActive(-1);}}}/>
  {open&&<div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"><ul id={`${id}-list`} role="listbox" aria-label="Tài khoản quảng cáo" className="max-h-64 overflow-auto">{matches.map((a,i)=><li key={a.metaId} id={`${id}-option-${i}`} role="option" aria-selected={a.metaId===value} onMouseDown={e=>e.preventDefault()} onMouseMove={()=>setActive(i)} onClick={()=>choose(a)} className={`cursor-pointer px-3 py-2 text-sm ${i===highlighted?'bg-blue-100':'hover:bg-slate-50'}`}><span className="font-medium">{a.name}</span><span className="text-slate-500"> · {a.metaId}{a.accountStatus==null?' — chưa rõ trạng thái':a.accountStatus!==1?' — trạng thái '+a.accountStatus:' — hoạt động'} · {a.currency||'chưa rõ tiền tệ'} · {a.timeZone||'chưa rõ múi giờ'}</span></li>)}</ul>{!matches.length&&<p className="px-3 py-2 text-sm text-slate-500">{accounts.length?'Không tìm thấy tài khoản phù hợp với từ khóa và bộ lọc.':'Chưa có tài khoản. Hãy tải danh sách phía trên.'}</p>}</div>}
  {editing&&text&&!value&&<p className="mt-1 text-xs text-slate-500">Chọn một tài khoản trong danh sách; chữ đang gõ chưa phải tài khoản đã chọn.</p>}
 </div>;
}
