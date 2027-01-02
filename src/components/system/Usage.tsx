'use client';
import {useEffect,useState} from 'react';
type Usage={checked:string;bytes:number;files:number|null;tables:{name:string;bytes:number}[];pending:number;late:number;sending:number;reports:number;stopped:boolean};
const label:Record<string,string>={ops_records:'Báo cáo, lịch và bộ nhớ đệm',fanpage_publish_requests:'Yêu cầu đăng Fanpage',creatives:'Thư viện nội dung',launcher_working_drafts:'Nháp quảng cáo',meta_post_ad_requests:'Lịch sử tạo quảng cáo',meta_evaluation_runs:'Các lần đánh giá'};
const mb=(n:number)=>(n/1e6).toLocaleString('vi-VN',{maximumFractionDigits:2})+' MB';
function Meter({name,size,cap}:{name:string;size:number|null;cap:number}){
 const pct=size===null?0:size/cap*100;
 return <div className="space-y-2 rounded-xl border border-slate-200 p-4">
 <div className="flex justify-between gap-2"><strong>{name}</strong><span>{size===null?'Chưa có số liệu':pct.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%'}</span></div>
 {size!==null&&<><div className="h-2 rounded bg-slate-200 overflow-hidden"><div className={'h-full '+(pct>=90?'bg-red-500':pct>=75?'bg-amber-500':'bg-emerald-500')} style={{width:Math.min(100,pct)+'%'}}/></div>
 <p>{mb(size)} / {mb(cap)} {pct>=75&&<strong> · Cần kiểm tra dung lượng</strong>}</p></>}
 </div>
}
export default function UsagePanel(){
 const [data,set]=useState<Usage|null>(null),[busy,B]=useState(true),[error,E]=useState(false);
 async function load(signal?:AbortSignal){
  B(true);E(false);
  try{const r=await fetch('/api/system/usage',{signal,cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(!signal?.aborted)set(d)}
  catch{if(!signal?.aborted)E(true)}finally{if(!signal?.aborted)B(false)}
 }
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort()},[]);
 return <section className="rounded-xl border border-slate-200 p-5 bg-white space-y-4 text-sm">
 <div className="flex items-center justify-between gap-3 flex-wrap"><div><h2 className="text-base font-bold">Dung lượng Supabase</h2><p className="text-slate-500 text-xs">Theo gói Free · {data?'Cập nhật '+new Date(data.checked).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' (giờ Việt Nam)':'Chỉ tải khi mở mục này'}</p></div>
 <button className="rounded-lg border px-3 py-2 font-semibold" disabled={busy} onClick={()=>void load()}>{busy?'Đang đo…':'Đo lại'}</button></div>
 {error&&<p role="alert">Không tải được số liệu mới. Hãy thử lại.</p>}
 {data&&<><div className="grid gap-3 sm:grid-cols-2"><Meter name="Cơ sở dữ liệu" size={data.bytes} cap={500e6}/><Meter name="Tệp Storage" size={data.files} cap={1e9}/></div>
 <details><summary className="cursor-pointer font-medium">5 bảng ứng dụng lớn nhất</summary>{data.tables?.map(t=><div key={t.name} className="flex justify-between gap-2 py-2 border-b border-slate-200"><span>{label[t.name]||t.name}</span><span>{mb(t.bytes)}</span></div>)}<p className="text-xs text-slate-500 mt-2">Số liệu gồm chỉ mục và phần dung lượng PostgreSQL đã cấp phát.</p></details>
 <div className="border-t border-slate-200 pt-3"><h3 className="font-semibold">Seeding · {data.stopped?'Đã tạm dừng tất cả':'Đã bật lịch toàn hệ thống'}</h3>
 <p>{data.pending} chờ gửi · {data.sending} đang gửi · {data.reports} lịch báo cáo đang bật</p>
 {data.late>0&&<a className="underline text-amber-600" href="/comments">{data.late} lượt trễ trên 15 phút. Kiểm tra giới hạn và lịch của Trang.</a>}</div></>}
 <p className="text-xs text-slate-500">Lưu lượng truyền ra và hạn mức tính theo tài khoản được cập nhật tại nhà cung cấp.</p>
 <div className="flex flex-wrap gap-4 text-sm font-semibold underline"><a target="_blank" rel="noreferrer" href="https://supabase.com/dashboard/org/ykwwfrqkonbeerfhyuof/usage">Supabase Usage ↗</a><a target="_blank" rel="noreferrer" href="https://vercel.com/conal175s-projects/~/usage">Vercel Usage ↗</a><a target="_blank" rel="noreferrer" href="https://developers.facebook.com/apps/1187144930371999/dashboard/">Meta API ↗</a></div>
 </section>
}
