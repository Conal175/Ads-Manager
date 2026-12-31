import {describeMeta,type MetaDetail} from '@/lib/launcher-diagnostics';
import React,{useState,useRef} from 'react';
import {issue,single,totals,type Entry} from '@/lib/launcher-board';
import type {Plan} from '@/lib/paused-plan';
type Check={groupCheck?:string;id?:string;plan?:Plan;accountName?:string;drive?:{selection?:string;name:string};error?:string;result?:{status:string;detail?:MetaDetail;stage?:string;field?:string;subcode?:number};history?:{stage:string;error_code?:number}[]};
async function request(row:Entry,action:string,check?:Check):Promise<Check>{
 const {campaign,group,item,p}=row;
 const res=await fetch('/api/launcher/paused',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
 ...(action==='confirm'?{id:check?.id,confirm:'CAMPAIGN_OFF'}:{...p,batch:{campaign,group,item},selection:check?.drive?.selection}),account:single(p.adAccountIds[0]),action
 })});
 const data=await res.json();if(!res.ok)throw Error([data.error,describeMeta(data.validation?.detail)].filter(Boolean).join(' · ')||'Lỗi máy chủ');return data;
}
export function BatchReview({rows,update,lock}:{rows:Entry[];update:(v:Entry[])=>void;lock:(v:boolean)=>void}){
 const [checks,set]=useState<Record<string,Check>>({}),[progress,tell]=useState(''),busy=useRef(false);
 const pending=rows.filter(r=>!r.done&&!r.hold);
 const ready=pending.length>0&&pending.every(r=>checks[r.item]?.id&&checks[r.item]?.plan);
 const summary=totals(pending);
 const started=useRef(false);
 React.useEffect(()=>{if(!started.current&&pending.length&&!rows.some(r=>r.hold)&&pending.every(r=>!issue(r.p))){started.current=true;void run('review')}},[]);
 async function run(action:'review'|'upload'|'confirm'){
  if(busy.current)return;
  if(action==='confirm'&&(!ready||!window.confirm('Tạo '+pending.length+' bài thật trên Meta với chiến dịch TẮT, nhóm và bài BẬT? Kiểm tra kỹ tài khoản, ngân sách và nhắm chọn trước khi xác nhận.')))return;
  busy.current=true;lock(true);
  let list=rows;
  if(action==='review')set({});
  try{
   for(const [i,r] of pending.entries()){
    const old=checks[r.item],id=r.item;
    if(action==='upload'&&!old?.drive?.selection)continue;
    tell((action==='confirm'?'Đang tạo':action==='upload'?'Đang tải video':'Đang kiểm tra')+' '+(i+1)+'/'+pending.length);
    let result:Check;
    try{
     const problem=issue(r.p);if(problem)throw Error(problem);
     result=await request(r,action,old);
    }catch(e){result={error:e instanceof Error?e.message:'Mất kết nối'}}
    if(action==='confirm'){
     const done=result.result?.status==='completed';
     list=list.map(x=>x.item===id?{...x,done,hold:!done&&result.result?.status!=='rejected'}:x);
     update(list);
     if(!done){
      const failure=result.history?.[0];
      if(result.result?.status==='rejected')result.error='Meta đã từ chối. Sửa bài rồi kiểm tra lại. Các cấp đã tạo sẽ được dùng lại.';
      const message=describeMeta(result.result?.detail)||[result.result?.field,result.result?.subcode,result.result?.stage||failure?.stage,failure?.error_code?'Meta #'+failure.error_code:'',result.error||'Đối chiếu lịch sử Meta trước khi tiếp tục.'].filter(Boolean).join(' · ');
      set(o=>({...o,[id]:{error:message}}));break
     }
    }else set(o=>({...o,[id]:result}));
   }
  }finally{lock(false);busy.current=false;tell('')}
 }
 return <>
 <p>{summary.campaigns} chiến dịch · {summary.groups} nhóm · {pending.length} bài · {summary.budget.toLocaleString('vi-VN')} đ/ngày {summary.unknown?'(chưa đủ)':''}</p>
 <p>Nhóm có chiến dịch gốc sẽ được kiểm tra bằng validate_only. Nhóm mới thiếu ID chiến dịch chỉ được kiểm tra nội bộ. Kiểm tra quyền và tài nguyên trước khi gửi. Chiến dịch TẮT · Nhóm và quảng cáo BẬT. Chưa phân phối khi chiến dịch tắt. Mỗi phiên kiểm tra có hiệu lực 10 phút.</p>
 <div className="mediaList">{rows.map(r=>{
 const c=checks[r.item],p=c?.plan;
 return <div key={r.item}><strong>{r.p.generatedAdName}</strong> · {c?.accountName} {r.p.adAccountIds[0]}
 <p className="whitespace-pre-wrap">{r.p.primaryText||r.p.effectiveObjectStoryId}</p><small>{r.p.headline}</small>
 <small>{r.p.generatedCampaignName} / {r.p.generatedAdsetName} · Trang {r.p.pageMetaId}</small>
 {r.done?'Đã tạo · Camp tắt':c?.error||(r.hold?'Cần đối chiếu lịch sử, không tự gửi lại':c?.drive?(c.drive.selection?'Cần tải video lên Meta':'Meta đang xử lý video, kiểm tra lại sau'):issue(r.p)||'')}
 {r.p.metaResources.filter(x=>x.kind==='flows').map(x=><small key={x.id}>Luồng chào Meta · {x.name}</small>)}
 {c?.groupCheck&&<p role="status">{c.groupCheck}</p>}
 {p&&<details><summary>{p.label||p.mode} · {p.cbo?'CBO':'ABO'} · {p.dailyBudgetMinor.toLocaleString('vi-VN')} đ · Xem thiết lập gửi</summary>
 <p>{p.link} {p.event} {p.pixel} · {p.imageFormat||p.postId}</p><small className="break-all">{p.tags}</small><pre>{JSON.stringify({objective:p.objective,optimization:p.goal,destination:p.destination,promoted:p.promoted,frequency:p.frequency,clickDays:p.clickDays,target:p.target,story:p.story,flow:p.flowId,utm:p.tags},null,2)}</pre></details>}</div>
 })}</div>
 <div className="bar"><button disabled={!!progress||!pending.length} onClick={()=>run('review')}>Kiểm tra lại tài nguyên</button>
 {pending.some(r=>checks[r.item]?.drive?.selection)&&<button disabled={!!progress} onClick={()=>run('upload')}>Tải video còn thiếu lên Meta</button>}
 <button className="mint" disabled={!ready||!!progress||rows.some(r=>r.hold)} onClick={()=>run('confirm')}>Xác nhận tạo {pending.length} bài · Camp tắt</button>
 <span role="status">{progress}</span></div></>
}
