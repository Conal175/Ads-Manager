import {useState} from 'react';
import {datesIn,historyWindow,summarizeDays,type SavedDay} from '@/lib/report-history';
import {readDays,writeDays} from '@/lib/report-device';
import {fmt} from '@/lib/report-stats';

type Props={uid:string;ids:string[];names:Record<string,string>;since:string;until:string;disabled:boolean};
export function SavedHistory({uid,ids,names,since,until,disabled}:Props){
 const [days,set]=useState<Record<string,SavedDay>|null>(null),[notice,note]=useState(''),[busy,working]=useState(false);
 const range=historyWindow(),dates=datesIn(since,until);
 async function view(){
  working(true);note('');set(null);
  try{
   const local:Record<string,SavedDay>=await readDays(uid,ids,dates).catch(()=>({}));
   const known=Object.fromEntries(Object.entries(local).map(([k,d])=>[k,d.started]));
   const response=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'history',owner:uid,selected:ids,since,until,known})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error);
   const next:Record<string,SavedDay>={},changed:Record<string,SavedDay>={};
   for(const key of Object.keys(data.days)){
    next[key]=data.days[key]||local[key];
    if(data.days[key])changed[key]=data.days[key];
   }
   await writeDays(uid,changed).catch(()=>note('Chưa thể lưu trên thiết bị.'));
   set(next);
  }catch{note('Không đọc được lịch sử. Kiểm tra quyền tài khoản và thử lại.')}
  finally{working(false)}
 }
 return <section className="space-y-2">
 <b>Lịch sử 61 ngày</b>
 <p>{range.since} → {range.until} · Dùng tài khoản và kỳ đã chọn ở trên.</p>
 <button disabled={disabled||busy||!ids.length||!dates.length||since<range.since||until>range.until} onClick={view}>{busy?'Đang đối chiếu…':'Xem tổng hợp từ dữ liệu ngày'}</button>
 {notice&&<p role="status">{notice}</p>}
 {days&&ids.map(id=>{
  const missing=dates.filter(date=>!days[id+':'+date]);
  const list=dates.map(date=>days[id+':'+date]).filter(Boolean);
  const totals=summarizeDays(list);
  const units=[...new Set(list.map(d=>d.currency).filter(Boolean))];
  return <div key={id}><strong>{names[id]||id}</strong>
   {missing.length?<details><summary>Thiếu {missing.length}/{dates.length} ngày · Chưa tính tổng</summary><p>{missing.join(', ')}</p><small>Chọn ngày còn thiếu rồi nhấn Đồng bộ Meta.</small></details>:
    units.length>1?<p>Khác tiền tệ nên không gộp chi tiêu.</p>:<>
    <p>Chi tiêu <b>{fmt(totals.spend)} {units[0]}</b> · Hiển thị {fmt(totals.impressions)} · Nhấp {fmt(totals.clicks)} · CTR {fmt(totals.ctr)}% · CPC {fmt(totals.cpc)}</p>
    <details><summary>Chi tiêu từng ngày</summary>{dates.map((date,i)=><p key={date}>{date} · {fmt(summarizeDays([list[i]]).spend)} {units[0]}</p>)}</details></>}
   </div>
 })}
 {days&&<small>Để xem báo cáo đầy đủ, gồm tiếp cận và tần suất đúng kỳ, hãy đồng bộ Meta.</small>}
 </section>
}
