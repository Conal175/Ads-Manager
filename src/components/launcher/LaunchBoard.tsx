'use client';
import React,{useState,useRef,useEffect} from 'react';
import {distinctNames,distribute,duplicate,totals,issue,changeScope,type Entry,type Draft,type Level} from '@/lib/launcher-board';
import {campaigns} from '@/lib/meta-report';
import type {CreativeDTO} from '@/types/domain';
import {BatchMedia} from './BatchMedia';
import {BatchReview} from './BatchReview';
import './board.css';
const labels={campaign:'Chiến dịch',group:'Nhóm',item:'Bài'};
const names={campaign:'generatedCampaignName',group:'generatedAdsetName',item:'generatedAdName'} as const;
const columns=['Tên','Media','Tài khoản','Mục tiêu','Ngân sách/ngày','Đối tượng','Kiểm tra','Thao tác'];
type Props={base:Draft;media:CreativeDTO[];rows:Entry[];update:(r:Entry[])=>void;label:(s:string)=>string;open:(p?:Draft,step?:number)=>void;children:React.ReactNode;save:()=>void;state:string;locked:boolean};
export function LaunchBoard({base,media,rows,update,label,open,children,save,state,locked}:Props){
 const [modal,show]=useState(''),[edit,setEdit]=useState<{key:string;level:Level}>(),[busy,lock]=useState(false);
 const [selected,pick]=useState<string[]>([]),[fold,toggle]=useState<string[]>([]),[hide,omit]=useState<number[]>([]),[q,search]=useState(''),[notice,note]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(new URLSearchParams(location.search).has('adAccount'))show('Thiết lập')},[]);
 useEffect(()=>{if(modal)dialog.current?.showModal()},[modal]);
 const stats=totals(rows),chosen=rows.filter(r=>selected.includes(r.item));
 const enabled=!!base.productCode&&!!base.adAccountIds.length;
 const visible=rows.filter(r=>[r.p.generatedCampaignName,r.p.generatedAdsetName,r.p.generatedAdName,label(r.p.adAccountIds[0])].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 function close(){if(!busy){show('');setEdit(undefined);note('')}}
 function commit(next:Entry[]){
  if(JSON.stringify({...base,board:next}).length>470000){note('Bản nháp quá lớn. Hãy chia thành các lô nhỏ hơn.');return}
  update(next);close();pick([]);search('');toggle([]);
 }
 function configure(row?:Entry,level:Level='campaign'){
  if(row){
   setEdit({key:row[level],level});
   const p=row.p;
   open({...p,advancedSettings:{...p.advancedSettings,campaignName:p.generatedCampaignName,adsetName:p.generatedAdsetName,adName:p.generatedAdName}},level==='campaign'?1:level==='group'?2:3);
  }else{setEdit(undefined);open()}
  show('Thiết lập');
 }
 function add(){
  try{
   if(edit)commit(changeScope(rows,edit.level,edit.key,base));
   else if(enabled)commit(distinctNames(rows,distribute(base,[],[],false,1,1)));
   else note('Chọn tài khoản và sản phẩm ở bước Khởi tạo.');
  }catch(e){note((e as Error).message)}
 }
 function tree(items:Entry[],level:Level):React.ReactNode{
  return [...new Set(items.map(x=>x[level]))].map(key=>{
   const children=items.filter(r=>r[level]===key),r=children[0],p=r.p,s=p.advancedSettings;
   const leaf=level==='item',active=children.every(x=>selected.includes(x.item)),collapsed=fold.includes(key);
   const frozen=children.some(x=>x.done||x.hold);
   const asset=media.find(m=>m.id===p.creativeId);
   const money=totals(children);
   const editable=!frozen&&!leaf&&!money.unknown&&((level==='campaign')===(s.budgetLevel==='campaign'));
   const errors=children.filter(x=>!x.done&&(x.hold||issue(x.p))).length;
   const cells=[
   <div key="name" className="treeName" style={{paddingLeft:level==='campaign'?0:leaf?34:17}}>
    <input type="checkbox" aria-label={'Chọn '+p[names[level]]} checked={active} onChange={()=>pick([...selected.filter(id=>!children.some(x=>x.item===id)),...active?[]:children.map(x=>x.item)])}/>
    {!leaf&&<button onClick={()=>toggle(collapsed?fold.filter(v=>v!==key):[...fold,key])}>{collapsed?'▸':'▾'}</button>}
    <button title={p[names[level]]} disabled={frozen} onClick={()=>configure(r,level)}>{p[names[level]]||labels[level]}</button></div>,
    leaf?(p.flowType==='flow2_post_id'?<a key="post" href={'https://facebook.com/'+encodeURIComponent(p.effectiveObjectStoryId)} target="_blank" rel="noreferrer">Bài viết ↗</a>:s.imageHashes?s.creativeFormat==='carousel'?'Quay vòng':'Ảnh':asset?<a key="video" href={'https://drive.google.com/file/d/'+encodeURIComponent(asset.driveFileId)+'/view'} target="_blank" rel="noreferrer">{asset.thumbnailUrl&&<img width="42" src={asset.thumbnailUrl} alt=""/>}{asset.creativeCode} ↗</a>:s.metaVideoId):children.length+' bài',
    level==='campaign'?label(p.adAccountIds[0]):'',level==='campaign'?campaigns[p.objective]||p.objective:level==='group'?s.optimization:'',
    editable?<input key={money.budget} aria-label={'Ngân sách '+p[names[level]]} type="number" min={1} defaultValue={money.budget} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{
     const v=Number(e.target.value);if(!Number.isSafeInteger(v)||v<=0){e.target.value=String(money.budget);return}
     if(v!==money.budget)update(changeScope(rows,level,key,level==='campaign'?{...p,budgetAmount:String(v),advancedSettings:{...s,budgetAmount:String(v)}}:{...p,dailyBudget:v}));
    }}/>:leaf?'':level==='group'&&s.budgetLevel==='campaign'?'Theo CBO':money.unknown?'Cần kiểm tra':money.budget.toLocaleString('vi-VN')+' ₫',
    level==='group'?p.metaResources.find(x=>x.kind==='audiences')?.name||(p.targetPresetCodes as string[])?.join(', ')||[s.locations,s.ageMin,s.ageMax].filter(Boolean).join(' · '):'',
    <span key="check" className={errors?'warn':'ok'}>{children.every(x=>x.done)?'Đã tạo':errors?leaf?r.hold?'Cần đối chiếu':issue(p):errors+' cần kiểm tra':'Đang soạn'}</span>,
    <div key="tools" className="bar"><button title={'Nhân bản '+labels[level]} disabled={frozen&&level!=='campaign'} onClick={()=>commit(distinctNames(rows,duplicate(children,level)))}>Nhân bản</button>
    {!leaf&&!frozen&&<button onClick={()=>commit(distinctNames(rows,duplicate([r],level==='campaign'?'group':'item')))}>{level==='campaign'?'+ Nhóm':'+ Bài'}</button>}</div>];
   return <React.Fragment key={key}><tr className={level}>{cells.map((v,i)=>!hide.includes(i)&&<td key={i}>{v}</td>)}</tr>
   {!leaf&&(!collapsed||q)&&tree(children,level==='campaign'?'group':'item')}</React.Fragment>
  })
 }
 return <section className="launchBoard">
 <div className="bar"><button onClick={()=>configure()}>{enabled?base.productCode+' · '+base.adAccountIds.length+' TK · Thiết lập':'Thiết lập chung'}</button>
 <button disabled={!enabled} onClick={()=>show('Chọn media và phân bổ')}>Chọn media</button>
 <button onClick={()=>configure()}>+ Chiến dịch</button>
 <small style={{marginRight:'auto'}}>{state}</small><button disabled={locked} onClick={save}>Lưu nháp</button>
 <button className="mint" disabled={!rows.length||locked} onClick={()=>show('Kiểm tra và tạo tạm dừng')}>Kiểm tra và tạo tạm dừng</button></div>
 <div className="summary">{['Chiến dịch','Nhóm','Quảng cáo','Ngân sách/ngày','Cần kiểm tra'].map((t,i)=><div key={t}><small>{t}</small><b>{[stats.campaigns,stats.groups,rows.length,stats.budget.toLocaleString('vi-VN')+' ₫'+(stats.unknown?' *':''),rows.filter(r=>!r.done&&(r.hold||issue(r.p))).length][i]}</b></div>)}</div>
 {stats.unknown>0&&<small>* Chưa gồm {stats.unknown} ngân sách thiếu hoặc trọn đời.</small>}
 <div className="bar"><input type="search" placeholder="Tìm tên hoặc tài khoản" value={q} onChange={e=>{search(e.target.value);pick([])}}/>
 <button onClick={()=>toggle(fold.length?[]:rows.map(x=>x.campaign))}>{fold.length?'Mở tất cả':'Thu gọn'}</button>
 <button onClick={()=>show('Tùy chỉnh bảng')}>Tùy chỉnh bảng</button>
 {!!selected.length&&<><button onClick={()=>commit(distinctNames(rows,duplicate(chosen,'item')))} disabled={chosen.some(x=>x.done||x.hold)}>Nhân bản {selected.length} bài</button>
 <button onClick={()=>show('Nội dung chung')} disabled={chosen.some(x=>x.done||x.hold||x.p.flowType==='flow2_post_id')}>Sửa nội dung</button>
 <button onClick={()=>{if(confirm('Chỉ bỏ khỏi bảng soạn, không xóa trên Meta. Tiếp tục?'))commit(rows.filter(x=>!selected.includes(x.item)))}}>Bỏ khỏi bảng</button></>}</div>
 {notice&&!modal&&<p role="alert">{notice}</p>}
 <div className="scroll"><table><thead><tr>{columns.map((c,i)=>!hide.includes(i)&&<th key={c}><div style={{width:[305,120,160,140,140,150,155,185][i]}}>{c}</div></th>)}</tr></thead><tbody>{tree(visible,'campaign')}</tbody></table>
 {!visible.length&&<div className="empty"><strong>{rows.length?'Không tìm thấy bài phù hợp':'Tạo chiến dịch đầu tiên'}</strong>
 {!rows.length&&<><p>Chọn tài khoản và mục tiêu. Sau đó thêm một bài hoặc phân bổ nhiều video.</p><button className="mint" onClick={()=>configure()}>Bắt đầu thiết lập</button></>}</div>}</div>
 {modal&&<dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} className={modal==='Thiết lập'?'drawer':''}>
 <div className="bar dialogHead"><strong style={{marginRight:'auto'}}>{edit?'Chỉnh sửa · '+labels[edit.level]:modal}</strong>
 {modal==='Thiết lập'&&<><button onClick={add} className="mint">{edit?'Áp dụng cho '+labels[edit.level]:'Thêm vào bảng'}</button>
 {!edit&&enabled&&<button onClick={()=>show('Chọn media và phân bổ')}>Chọn nhiều media</button>}</>}
 <button disabled={busy} onClick={close}>Đóng</button></div>
 {notice&&<p role="alert">{notice}</p>}
 {modal==='Thiết lập'?children:modal==='Kiểm tra và tạo tạm dừng'?<BatchReview rows={rows} update={update} lock={lock}/>:modal==='Tùy chỉnh bảng'?columns.map((c,i)=>i>0&&<label key={c}><input type="checkbox" checked={!hide.includes(i)} onChange={()=>omit(hide.includes(i)?hide.filter(x=>x!==i):[...hide,i])}/> {c}</label>):modal==='Nội dung chung'?<form onSubmit={e=>{e.preventDefault();const primaryText=String(new FormData(e.currentTarget).get('text'));commit(rows.map(x=>selected.includes(x.item)?{...x,p:{...x.p,primaryText}}:x))}}><textarea required name="text" defaultValue={chosen[0]?.p.primaryText}/><button>Áp dụng cho {chosen.length} bài</button></form>:<BatchMedia base={base} media={media} add={v=>commit(distinctNames(rows,v))}/>}
 </dialog>}
 </section>
}
