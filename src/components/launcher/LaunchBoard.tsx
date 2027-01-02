'use client';
import {stale,repairSlots} from '@/lib/launcher-placement';
import {buttons,ctas} from '@/lib/launcher-options';
import {allocate,sheetNames} from '@/lib/board-names';
import {MetaSubmit} from './MetaSubmit';
import React,{useState,useRef,useEffect} from 'react';
import {distinctNames,distribute,duplicate,totals,issue,changeScope,type Entry,type Draft,type Level} from '@/lib/launcher-board';
import {campaigns} from '@/lib/meta-report';
import type {CreativeDTO} from '@/types/domain';
import {libraryHandoff,matchLibraryHandoff} from '@/lib/launcher-library-handoff';
import {BatchMedia} from './BatchMedia';
import {BatchReview} from './BatchReview';
import './board.css';
const labels={campaign:'Chiến dịch',group:'Nhóm',item:'Bài'};
const names={campaign:'generatedCampaignName',group:'generatedAdsetName',item:'generatedAdName'} as const;
const columns=['Tên','Media','Tài khoản','Mục tiêu','Ngân sách/ngày','Đối tượng / Nội dung','Kiểm tra','Thao tác'];
type Props={repairBase:()=>void;base:Draft;media:CreativeDTO[];rows:Entry[];update:(r:Entry[])=>void;label:(s:string)=>string;open:(p?:Draft,step?:number)=>void;children:React.ReactNode;save:()=>void;state:string;locked:boolean};
export function LaunchBoard({repairBase,base,media,rows,update,label,open,children,save,state,locked}:Props){
 const [modal,show]=useState(''),[edit,setEdit]=useState<{key:string;level:Level}>(),[busy,lock]=useState(false);
 const [selected,pick]=useState<string[]>([]),[fold,toggle]=useState<string[]>([]),[hide,omit]=useState<number[]>([]),[q,search]=useState(''),[notice,note]=useState('');
 const [handoff,setHandoff]=useState<number[]>([]);
 const [copy,setCopy]=useState<{items:Entry[],level:Level}>();
 const [destination,place]=useState<Entry>(),[allocating,wait]=useState(false);
 const allocatingRef=useRef(false);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const p=new URLSearchParams(location.search);if(p.has('adAccount')||p.has('copy'))show('Thiết lập');const received=libraryHandoff(p);setHandoff(received.ids);if(received.error)note(received.error)},[]);
 useEffect(()=>{if(modal)dialog.current?.showModal()},[modal]);
 const seedLink=(entries:Entry[])=>{const ids=entries.filter(e=>e.done).map(e=>e.item);return ids.length?<a href={'/comments?items='+ids.join(',')} target="_blank" rel="noreferrer">Seeding {ids.length}</a>:null};
 const stats=totals(rows),chosen=rows.filter(r=>selected.includes(r.item));
 const enabled=!!base.productCode&&!!base.adAccountIds.length;
 const received=matchLibraryHandoff(handoff,media,base.productCode);
 const visible=rows.filter(r=>[r.p.generatedCampaignName,r.p.generatedAdsetName,r.p.generatedAdName,label(r.p.adAccountIds[0])].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 function close(){if(!busy){show('');place(undefined);setEdit(undefined);note('')}}
 async function commit(next:Entry[],after?:()=>void){
  if(allocatingRef.current)return;
  allocatingRef.current=true;wait(true);
  try{
  const known=new Set(rows.map(r=>r.campaign));
  const added=next.filter(r=>!known.has(r.campaign));
  if(added.length){
   const named=await allocate(added,media);
   next=next.map(x=>named.find(y=>y.item===x.item)||x);
  }
  const numbers=Object.fromEntries(next.filter(x=>x.code).map(x=>[x.campaign,x.code!]));
  next=sheetNames(next,numbers,media);

  if(JSON.stringify({...base,board:next}).length>470000){note('Bản nháp quá lớn. Hãy chia thành các lô nhỏ hơn.');return}
  update(next);close();pick([]);search('');toggle([]);after?.();
  }catch(e){note((e as Error).message)}finally{allocatingRef.current=false;wait(false)}

 }
 function configure(row?:Entry,level:Level='campaign'){
  if(row){
   setEdit({key:row[level],level});
   const p=row.p;
   open({...p,advancedSettings:{...p.advancedSettings}},level==='campaign'?1:level==='group'?2:3);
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
 function move(ids:string[],to:Entry){
  const source=rows.filter(r=>ids.includes(r.item));
  if(!source.length||rows.some(r=>r.group===to.group&&(r.done||r.hold))||source.some(r=>r.done||r.hold||r.campaign!==to.campaign||r.p.pageMetaId!==to.p.pageMetaId)){note('Chỉ chuyển bài chưa gửi trong cùng chiến dịch và Trang.');return}
  const moved=source.map(r=>changeScope([{...to,item:r.item}],'item',r.item,r.p)[0]);
  void commit([...rows.filter(r=>!ids.includes(r.item)),...moved]);
 }
 function tree(items:Entry[],level:Level):React.ReactNode{
  return [...new Set(items.map(x=>x[level]))].map(key=>{
   const children=rows.filter(r=>r[level]===key),r=children[0],p=r.p,s=p.advancedSettings;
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
    leaf?<span title={p.primaryText}>{p.primaryText||p.headline||'—'}</span>:level==='group'?p.metaResources.find(x=>x.kind==='audiences')?.name||(p.targetPresetCodes as string[])?.join(', ')||[s.locations,s.ageMin,s.ageMax].filter(Boolean).join(' · '):'',
    <button type="button" disabled={frozen} onClick={()=>configure(r,level)} key="check" className={errors?'warn':'ok'}>{children.every(x=>x.done)?'Đã tạo':errors?leaf?r.hold?'Cần đối chiếu':issue(p):errors+' cần kiểm tra':'Đủ thông tin'}</button>,
    <div key="tools" className="bar">{seedLink(children)}<button title={'Nhân bản '+labels[level]} disabled={frozen&&level!=='campaign'} onClick={()=>{setCopy({items:children,level});show('Nhân bản')}}>Nhân bản</button>
    {level==='group'&&!frozen&&<button onClick={()=>{place(r);show('Chọn media và phân bổ')}}>+ Media</button>}
    {!leaf&&!frozen&&<button onClick={()=>commit(distinctNames(rows,duplicate([r],level==='campaign'?'group':'item')))}>{level==='campaign'?'+ Nhóm':'+ Bài'}</button>}</div>];
   return <React.Fragment key={key}><tr className={level} draggable={leaf&&!frozen} onDragStart={e=>e.dataTransfer.setData('text/plain',r.item)} onDragOver={e=>{if(level==='group')e.preventDefault()}} onDrop={e=>{if(level==='group'){e.preventDefault();move([e.dataTransfer.getData('text/plain')],r)}}}>{cells.map((v,i)=>!hide.includes(i)&&<td key={i}>{v}</td>)}</tr>
   {!leaf&&(!collapsed||q)&&tree(items.filter(x=>x[level]===key),level==='campaign'?'group':'item')}</React.Fragment>
  })
 }
 const outdated=rows.filter(r=>!r.hold&&!r.done&&stale(r.p.advancedSettings));
 return <section className="launchBoard">
 {outdated.length>0&&<div className="bar" role="alert">
 <span className="warn">{new Set(outdated.map(x=>x.group)).size} nhóm có vị trí cũ. Bỏ Bảng tin video Facebook, Khám phá Instagram nếu có và cập nhật mã Threads. Kiểm tra lại vị trí còn lại.</span>
 <button type="button" disabled={locked||busy||allocating} onClick={()=>{repairBase();update(rows.map(r=>outdated.includes(r)?{...r,p:{...r.p,advancedSettings:repairSlots(r.p.advancedSettings)}}:r))}}>Cập nhật vị trí trong bản nháp</button>
 </div>}
 <div className="bar">{seedLink(chosen)}<button onClick={()=>configure()}>{enabled?base.productCode+' · '+base.adAccountIds.length+' TK · Thiết lập':'Thiết lập chung'}</button>
 {base.adAccountIds.length>0&&<MetaSubmit key={base.adAccountIds[0]} scheduled={false} clearSchedule={()=>{}} account={base.adAccountIds[0]} payload={base}/>}
 <button disabled={!enabled||locked} onClick={()=>show('Chọn media và phân bổ')}>Chọn media</button>
 <button onClick={()=>configure()}>+ Chiến dịch</button>
 <small style={{marginRight:'auto'}}>{state}</small><button disabled={locked} onClick={save}>Lưu nháp</button>
 </div>
 {handoff.length>0&&<div className="bar" role="status"><strong>Nhận {handoff.length} Media từ Thư viện</strong><span>{received.media.length?received.media.map(m=>m.creativeCode).join(', '):locked?'Đang chờ dữ liệu hoặc chọn bản nháp.':received.error}</span><button disabled={locked} onClick={()=>enabled&&!received.error?show('Chọn media và phân bổ'):configure()}>{enabled&&!received.error?'Xem lựa chọn':'Thiết lập tài khoản / sản phẩm'}</button><button onClick={()=>setHandoff([])}>Bỏ lựa chọn chuyển sang</button></div>}
 <div className="summary">{['Chiến dịch','Nhóm','Quảng cáo','Ngân sách/ngày','Cần kiểm tra'].map((t,i)=><div key={t}><small>{t}</small><b>{[stats.campaigns,stats.groups,rows.length,stats.budget.toLocaleString('vi-VN')+' ₫'+(stats.unknown?' *':''),rows.filter(r=>!r.done&&(r.hold||issue(r.p))).length][i]}</b></div>)}</div>
 {stats.unknown>0&&<small>* Chưa gồm {stats.unknown} ngân sách thiếu hoặc trọn đời.</small>}
 <div className="bar"><input type="search" placeholder="Tìm tên hoặc tài khoản" value={q} onChange={e=>{search(e.target.value);pick([])}}/>
 <button onClick={()=>toggle(fold.length?[]:rows.map(x=>x.campaign))}>{fold.length?'Mở tất cả':'Thu gọn'}</button>
 <button onClick={()=>show('Tùy chỉnh bảng')}>Tùy chỉnh bảng</button>
 {!!selected.length&&<><button onClick={()=>{setCopy({items:chosen,level:'item'});show('Nhân bản')}} disabled={chosen.some(x=>x.done||x.hold)}>Nhân bản {selected.length} bài</button>
 <select value="" aria-label="Di chuyển bài" onChange={e=>{const r=rows.find(x=>x.group===e.target.value);if(r)move(selected,r)}}><option value="">Chuyển tới nhóm…</option>{rows.filter((r,i)=>r.campaign===chosen[0]?.campaign&&rows.findIndex(x=>x.group===r.group)===i).map(r=><option key={r.group} value={r.group}>{r.p.generatedAdsetName}</option>)}</select>
 <button onClick={()=>show('Nội dung chung')} disabled={chosen.some(x=>x.done||x.hold||x.p.flowType==='flow2_post_id')}>Sửa nội dung</button>
 <button onClick={()=>{if(confirm('Chỉ bỏ khỏi bảng soạn, không xóa trên Meta. Tiếp tục?'))commit(rows.filter(x=>!selected.includes(x.item)))}}>Bỏ khỏi bảng</button></>}</div>
 {notice&&!modal&&<p role="alert">{notice}</p>}
 <div className="scroll"><table><thead><tr>{columns.map((c,i)=>!hide.includes(i)&&<th key={c}><div style={{width:[305,120,160,140,140,150,155,265][i]}}>{c}</div></th>)}</tr></thead><tbody>{tree(visible,'campaign')}</tbody></table>
 {!visible.length&&<div className="empty"><strong>{rows.length?'Không tìm thấy bài phù hợp':'Tạo chiến dịch đầu tiên'}</strong>
 {!rows.length&&<><p>Chọn tài khoản và mục tiêu. Sau đó thêm một bài hoặc phân bổ nhiều video.</p><button className="mint" onClick={()=>configure()}>Bắt đầu thiết lập</button></>}</div>}</div>
 <div className="bar footV3"><strong style={{marginRight:'auto'}}>{stats.campaigns} chiến dịch · {stats.groups} nhóm · {rows.length} bài · {stats.budget.toLocaleString('vi-VN')} ₫/ngày</strong>
 <span>Chiến dịch tắt · Nhóm và bài bật</span>
 <button className="mint" disabled={!rows.length||locked||allocating||!rows.some(r=>!r.done&&!r.hold)} onClick={()=>show('Kiểm tra trước khi tạo')}>Kiểm tra trước khi tạo</button></div>
 {modal&&<dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} className={modal==='Thiết lập'?'drawer':''}>
 {allocating&&<p role="status">Đang cấp số chiến dịch…</p>}
 <div className="bar dialogHead"><strong style={{marginRight:'auto'}}>{edit?'Chỉnh sửa · '+labels[edit.level]:modal}</strong>
 {modal==='Thiết lập'&&<><button onClick={add} className="mint">{edit?'Áp dụng cho '+labels[edit.level]:'Thêm vào bảng'}</button>
 {!edit&&enabled&&<button onClick={()=>show('Chọn media và phân bổ')}>Chọn nhiều media</button>}</>}
 {edit?.level==='item'&&<button onClick={()=>{const next=rows[rows.findIndex(x=>x.item===edit.key)+1];if(next&&!next.done&&!next.hold)void commit(changeScope(rows,'item',edit.key,base),()=>configure(next,'item'));else add()}}>Lưu và mở bài tiếp</button>}
 <button disabled={busy||allocating} onClick={close}>Đóng</button></div>
 {notice&&<p role="alert">{notice}</p>}
 {modal==='Nhân bản'&&copy?<form onSubmit={e=>{
 e.preventDefault();const data=new FormData(e.currentTarget),count=Number(data.get('count'));
 if(!Number.isInteger(count)||count<1||count*copy.items.length>100){note('Tối đa 100 bài mỗi lần nhân bản.');return}
 const destination=rows.find(x=>x.group===data.get('to'));
 const copies=Array.from({length:count},()=>duplicate(copy.items,copy.level)).flat().map(x=>{
 const row=destination?changeScope([{...destination,item:x.item}],'item',x.item,x.p)[0]:x;
 const p={...row.p,advancedSettings:{...row.p.advancedSettings}};
 if(copy.level==='campaign')p.advancedSettings.campaignName='';
 if(copy.level!=='item')p.advancedSettings.adsetName='';
 if(data.has('clear')&&p.flowType!=='flow2_post_id'){p.primaryText='';p.headline=''}
 if(data.has('replace')){p.creativeId=undefined;p.flowType='flow1_drive';p.effectiveObjectStoryId='';p.advancedSettings.metaVideoId='';p.advancedSettings.imageHashes='';p.advancedSettings.creativeFormat='';p.advancedSettings.adName='';p.metaResources=p.metaResources.filter(x=>x.kind!=='videos')}
 return {...row,p};
 });
 void commit(distinctNames(rows,copies));
 }}><label>Số bản sao<input type="number" name="count" min={1} max={100} defaultValue={1}/></label>
 {copy.level==='item'&&<select name="to"><option value="">Giữ nhóm gốc</option>{rows.filter((r,i)=>!r.done&&!r.hold&&copy.items.every(x=>x.campaign===r.campaign&&x.p.pageMetaId===r.p.pageMetaId)&&rows.findIndex(x=>x.group===r.group)===i).map(r=><option key={r.group} value={r.group}>{r.p.generatedAdsetName}</option>)}</select>}
 <label><input type="checkbox" name="replace"/> Chọn lại media sau khi nhân bản</label><label><input type="checkbox" name="clear"/> Để trống nội dung và tiêu đề mới</label><button disabled={allocating}>Nhân bản {labels[copy.level]}</button></form>:modal==='Thiết lập'?children:modal==='Kiểm tra trước khi tạo'?<BatchReview rows={rows} update={update} lock={lock}/>:modal==='Tùy chỉnh bảng'?columns.map((c,i)=>i>0&&<label key={c}><input type="checkbox" checked={!hide.includes(i)} onChange={()=>omit(hide.includes(i)?hide.filter(x=>x!==i):[...hide,i])}/> {c}</label>):modal==='Nội dung chung'?<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
 const fill=(key:string,old:string)=>String(f.get(key)||'').trim()&&(!old||f.has('overwrite'))?String(f.get(key)):old;
 commit(rows.map(x=>selected.includes(x.item)?{...x,p:{...x.p,primaryText:fill('text',x.p.primaryText),headline:fill('headline',x.p.headline),ctaType:fill('cta',String(x.p.ctaType||'')),advancedSettings:{...x.p.advancedSettings,description:fill('desc',x.p.advancedSettings.description),destinationUrl:fill('url',x.p.advancedSettings.destinationUrl)}}}:x))}}>
 <p>Để trống để giữ nguyên. Mặc định chỉ điền phần còn thiếu.</p>
 <textarea name="text" placeholder="Văn bản chính"/><input name="headline" placeholder="Tiêu đề"/><input name="desc" placeholder="Mô tả"/><input name="url" placeholder="URL website"/>
 <select name="cta"><option value="">Giữ nút hiện tại</option>{ctas(chosen[0].p.advancedSettings.destinationType,chosen[0].p.objective).map(k=><option value={k} key={k}>{buttons[k]||k}</option>)}</select>
 <label><input type="checkbox" name="overwrite"/>Ghi đè giá trị đang có</label><button>Áp dụng cho {chosen.length} bài</button></form>:<BatchMedia base={destination?.p||base} fixed={!!destination} media={media} handoff={destination?[]:handoff} add={v=>commit(distinctNames(rows,destination?v.map(x=>({...x,campaign:destination.campaign,group:destination.group})):v),()=>{if(!destination)setHandoff([])})}/>}
 </dialog>}
 </section>
}

