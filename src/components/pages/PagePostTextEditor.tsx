'use client';
import {useRef,useState} from 'react';
import {insertPostText,MAX_PAGE_POST_CHARS} from '@/lib/post-text-tools';
export function PagePostTextEditor({id,value,onChange,disabled=false,rows=4}:{id?:string;value:string;onChange:(value:string)=>void;disabled?:boolean;rows?:number}){
 const field=useRef<HTMLTextAreaElement>(null);const [notice,setNotice]=useState('');
 const count=Array.from(value).length;
 function insert(text:string){const area=field.current;if(!area)return;const result=insertPostText(value,area.selectionStart,area.selectionEnd,text);if(!result){setNotice('Nội dung vượt 20.000 ký tự.');return;}setNotice('');onChange(result.text);requestAnimationFrame(()=>{area.focus();area.setSelectionRange(result.caret,result.caret);});}
 function edit(text:string){setNotice('');onChange(text);}
 return <div className="space-y-2"><textarea ref={field} id={id} rows={rows} value={value} disabled={disabled} onChange={e=>edit(e.target.value)} className="block w-full rounded-lg border p-3 text-sm font-normal" placeholder="Nhập nội dung bài viết"/>
 <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-xs text-slate-600">Chèn nhanh:</span>{['😊','❤️','👍','🎉','📍','✨'].map(symbol=><button key={symbol} type="button" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert(symbol)} aria-label={`Chèn ${symbol}`} className="rounded border px-2 py-1 text-sm disabled:opacity-50">{symbol}</button>)}<button type="button" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('#')} className="rounded border px-2 py-1 text-sm disabled:opacity-50"># Hashtag</button><button type="button" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>insert('\n')} className="rounded border px-2 py-1 text-sm disabled:opacity-50">Xuống dòng</button><span className={`ml-auto text-xs ${count>MAX_PAGE_POST_CHARS?'text-red-700':'text-slate-500'}`}>{count.toLocaleString('vi-VN')} / 20.000 ký tự</span></div>
 <p className="text-xs text-slate-500">Emoji và hashtag là văn bản trong bài, không phải cảm xúc hay gắn thẻ của Meta.</p>{(notice||count>MAX_PAGE_POST_CHARS)&&<p role="alert" className="text-xs text-red-700">{notice||'Nội dung vượt 20.000 ký tự; hãy rút ngắn trước khi xem lại.'}</p>}</div>;
}
