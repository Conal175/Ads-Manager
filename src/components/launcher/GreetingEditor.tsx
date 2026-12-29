'use client';
import {useState} from 'react';
import type {AdPresetDTO} from '@/types/domain';
export function GreetingEditor({page,source,onSave}:{page:string;source:string;onSave:(p:AdPresetDTO)=>void}){
 const [name,setName]=useState(''),[text,setText]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 let preview=source;
 try{const obj=JSON.parse(source);preview=typeof obj.message?.text==='string'?obj.message.text:''}catch{}
 async function save(){
  setBusy(true);try{
   const res=await fetch('/api/launcher/greetings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,text,page})});
   const d=await res.json();if(!res.ok)throw Error(d.error);
   onSave(d);setNote('Đã lưu và chọn mẫu cho Trang này.');setText('');setName('');
  }catch(e){setNote(e instanceof Error?e.message:'Lưu thất bại')}finally{setBusy(false)}
 }
 return <div className="space-y-2 text-sm">
 {preview&&<p className="whitespace-pre-wrap rounded-xl bg-blue-50 p-3">{preview}</p>}
 <details><summary className="cursor-pointer text-teal-800">Tạo lời chào riêng cho Trang</summary>
 {preview&&<button type="button" onClick={()=>setText(preview.slice(0,1000))}>Chép phần văn bản đang chọn</button>}
 <input className="my-2 block w-full rounded border p-2" placeholder="Tên mẫu" value={name} onChange={e=>setName(e.target.value)} maxLength={100}/>
 <textarea className="w-full rounded border p-2" placeholder="Lời chào văn bản, tối đa 1.000 ký tự" maxLength={1000} value={text} onChange={e=>setText(e.target.value)}/>
 <button type="button" className="pulse-primary" disabled={busy||!text.trim()||!name.trim()} onClick={save}>Lưu và chọn</button> {note}</details></div>
}
