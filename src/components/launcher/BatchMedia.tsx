import React,{useEffect,useState} from 'react';
import {matchLibraryHandoff} from '@/lib/launcher-library-handoff';
import {cachedReports} from '@/lib/report-device';
import {normalizeResult,type Row} from '@/lib/meta-report';
import {campaignsFor,resolveRule,testGroup} from '@/lib/campaign-advice';
import {fmt} from '@/lib/report-stats';
import {distribute,single,totals,type Entry,type Draft} from '@/lib/launcher-board';
import type {CreativeDTO} from '@/types/domain';
import {LIFECYCLE_LABELS} from '@/lib/format';
async function read(action:string){
 const res=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
 if(!res.ok)throw Error();return res.json();
}
export function BatchMedia({base,media,add,fixed,handoff=[]}:{fixed?:boolean;base:Draft;media:CreativeDTO[];add:(v:Entry[])=>void;handoff?:number[]}){
 const [reuse,useSaved]=useState(false);
 const [chosen,pick]=useState<number[]>([]),[query,search]=useState(''),[status,filter]=useState(''),[content,write]=useState(''),[cross,mix]=useState(false);
 const size=Number(base.advancedSettings.structure?.slice(2))||50;
 const [layout,layoutChange]=useState(fixed?'one':size===50?'one':'split');
 const [per,divide]=useState(size),[groups,split]=useState(1),[account,setAccount]=useState(single(base.adAccountIds[0]||'')),[goal,choose]=useState('');
 const [records,set]=useState<(Row&{grade:string})[]>([]),[period,note]=useState('');
 useEffect(()=>{
  let live=true;set([]);note('Đọc báo cáo trên máy…');
  (async()=>{
   const [d,r]=await Promise.all([read('bootstrap'),read('adviceRules')]);
   const cache=await cachedReports(d.uid,d.accounts.map((x:{id:string})=>x.id),[account],false);
   if(!live)return;
   const part=cache[account];if(!part){note('Chưa có báo cáo trên máy');return}
   const rows:Row[]=part.lines.map(normalizeResult);
   const all=rows.flatMap(x=>campaignsFor([x])).map(g=>({...g,id:account+':'+g.items[0].id}));
   set(all.map(g=>({...g.items[0],grade:testGroup(g,all,resolveRule(g,r.rules||{}),undefined,part.until).grade})));
   note(part.since+' – '+part.until+' · Theo từng bài đã chạy');
  })().catch(()=>{if(live)note('Không đọc được báo cáo trên máy')});return ()=>{live=false};
 },[account]);
 const [image,mode]=useState(false);
 const [posts,setPosts]=useState<Record<number,string>>({});
 const available=(m:CreativeDTO)=>m.posts.filter(p=>p.pageMetaId===base.pageMetaId&&p.effectiveObjectStoryId.startsWith(base.pageMetaId+'_'));
 const videos=media.filter(m=>m.product?.code===base.productCode&&m.mediaType.toLowerCase()===(image?'image':'video'));
 const [hint,Hint]=useState('');
 useEffect(()=>{
  if(!handoff.length||fixed)return;
  const result=matchLibraryHandoff(handoff,media,base.productCode);
  if(result.error){Hint(result.error);return}
  const matches=result.media,photo=matches[0]?.mediaType==='image';mode(photo);
  if(!photo)pick(matches.map(m=>m.id));
  else {const eligible=matches.filter(m=>available(m).length===1);setPosts(Object.fromEntries(eligible.map(m=>[m.id,available(m)[0].effectiveObjectStoryId])));pick(eligible.map(m=>m.id));}
  Hint(photo?'Ảnh cần chọn bài viết có sẵn của đúng Trang. Đã nhận '+matches.length+' ảnh.':'Đã khớp '+matches.length+'/'+handoff.length+' media theo sản phẩm.');
 },[]);
 const selected=chosen.map(id=>videos.find(m=>m.id===id)).filter((m):m is CreativeDTO=>!!m&&(!image||available(m).some(p=>p.effectiveObjectStoryId===posts[m.id])));
 const texts:string[]=[];
 const count=selected.length*(cross&&texts.length?texts.length:1)*base.adAccountIds.length;
 const plan=count>0&&count<=50&&Number.isInteger(per)&&Number.isInteger(groups)&&per>=1&&groups>=1?distribute(base,selected,texts,cross,per,groups):[];

 const rows=image?plan.map(r=>({...r,p:{...r.p,flowType:'flow2_post_id',creativeId:undefined,effectiveObjectStoryId:posts[r.p.creativeId!]||'',primaryText:'',headline:'',messagePresetCode:'',metaResources:r.p.metaResources.filter(t=>t.kind==='audiences'||t.kind==='pixels')}})):reuse?plan.map(row=>{
 const post=selected.find(x=>x.id===row.p.creativeId)?.posts.find(x=>x.pageMetaId===base.pageMetaId&&x.primaryText);
 return post?{...row,p:{...row.p,primaryText:post.primaryText,headline:post.headline}}:row;
 }):plan;
 const summary=totals(rows);
 return <>
 <div className="bar"><select aria-label="Định dạng" value={+image} onChange={e=>{mode(!!+e.target.value);pick([]);write('');mix(false)}}><option value="0">Video</option><option value="1">Ảnh · Bài có sẵn</option></select><input type="search"  placeholder="Tìm mã, tên, hook" value={query} onChange={e=>search(e.target.value)}/>
 <select aria-label="Vòng đời" value={status} onChange={e=>filter(e.target.value)}><option value="">Mọi trạng thái</option>{Object.entries(LIFECYCLE_LABELS).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}<option value="good">Có bài hiệu quả</option><option value="poor">Kém hiệu quả</option><option value="normal">Bình thường</option><option value="unused">Chưa thấy trong báo cáo</option><option value="page">Có bài trên Trang</option></select>
 <select aria-label="Tài khoản tham chiếu" value={account} onChange={e=>{choose('');setAccount(e.target.value)}}>{base.adAccountIds.map(single).map(k=><option key={k}>{k}</option>)}</select>
 <select aria-label="Kết quả" value={goal} onChange={e=>choose(e.target.value)}><option value="">Mọi loại kết quả</option>{[...new Set(records.map(x=>x.objective).filter(Boolean))].map(g=><option key={g}>{g}</option>)}</select></div>
 <small>{hint} {period} · {base.productCode} · {chosen.length} đã chọn</small>
 {image&&<p>Chọn bài ảnh đã đăng trên Fanpage {base.pageMetaId||'(chưa chọn)'}. Meta giữ nội dung gốc.</p>}
 <div className="mediaList libraryGrid">{videos.filter(m=>[m.fileName,m.creativeCode,m.hookAngle].join(' ').toLowerCase().includes(query.toLowerCase())).map(m=>{
 const ids=m.mediaCache.filter(c=>single(c.adAccountMetaId)===account).map(c=>c.metaVideoId);
 const stats=records.filter(x=>(!goal||x.objective===goal)&&((x.videoId&&ids.includes(x.videoId))||x.file===m.driveFileId&&!!x.file||!!x.postId&&m.posts.some(p=>p.effectiveObjectStoryId===x.postId)));
 const grade=({good:'Hiệu quả',normal:'Bình thường',poor:'Kém hiệu quả'} as Record<string,string>)[status];
 if(status&&(status==='unused'?!!stats.length:status==='page'?!available(m).length:grade?!stats.some(x=>x.grade===grade):status!==m.lifecycleStatus))return null;
 return <div key={m.id}><label><input type="checkbox" disabled={image&&!posts[m.id]} checked={chosen.includes(m.id)} onChange={e=>pick(e.target.checked?[...chosen,m.id]:chosen.filter(i=>i!==m.id))}/>
 {<img width="150" loading="lazy" decoding="async" alt="" src={'/api/creatives/'+m.id+'/thumbnail'} onError={e=>{e.currentTarget.style.display='none'}}/>} {m.creativeCode} · {m.fileName}</label>
 {image&&<select aria-label={'Chọn bài '+m.creativeCode} value={posts[m.id]||''} onChange={e=>{setPosts({...posts,[m.id]:e.target.value});if(!e.target.value)pick(chosen.filter(v=>v!==m.id))}}>
 <option value="">{available(m).length?'Chọn bài viết':'Chưa có bài trên Trang'}</option>{available(m).map(p=><option key={p.id} value={p.effectiveObjectStoryId}>{p.effectiveObjectStoryId} · {p.primaryText?.slice(0,45)}</option>)}</select>}
 <a target="_blank"  rel="noreferrer" href={'https://drive.google.com/file/d/'+encodeURIComponent(m.driveFileId)+'/view'}>Xem ↗</a>
 <small>{Object.entries(LIFECYCLE_LABELS).find(([k])=>k===m.lifecycleStatus)?.[1].label} · {m.fileSizeMb} MB</small>
 {stats.map(x=><small key={x.id}>{x.name} · {fmt(x.spend)} {x.currency} · {fmt(x.results)} {x.objective} · {fmt(x.value)}/KQ · {x.grade}</small>)}</div>
 })}{!videos.length&&<p>Chưa có media cho sản phẩm này. Kiểm tra Thư viện nội dung.</p>}</div>
 {!image&&<label><input type="checkbox" checked={reuse} onChange={e=>useSaved(e.target.checked)}/> Dùng nội dung và tiêu đề bài đã lưu của Trang nếu có</label>}
 {!fixed&&<div className="bar"><label>Phân bổ<select value={layout} onChange={e=>{
 const v=e.target.value;layoutChange(v);divide(v==='one'?50:v==='split'?3:1);split(v==='group'?50:1);
 }}><option value="one">Chung một nhóm</option><option value="group">Mỗi video một nhóm</option><option value="camp">Mỗi video một chiến dịch</option><option value="split">Chia đều</option></select></label>
 {layout==='split'&&<><label>Bài/nhóm<input type="number" min="1" value={per} onChange={e=>divide(+e.target.value)}/></label><label>Nhóm/camp<input type="number" min="1" value={groups} onChange={e=>split(+e.target.value)}/></label></>}
 <small>Để chia thủ công, dùng + Media tại nhóm hoặc kéo bài sang nhóm đích.</small></div>}
 <div className="bar"><strong>{count>50?'Tối đa 50 bài/lần':summary.campaigns+' chiến dịch · '+summary.groups+' nhóm · '+rows.length+' bài · '+fmt(summary.budget)+' đ/ngày'+(summary.unknown?' (thiếu ngân sách)':'')}</strong>
 <button className="mint" disabled={!rows.length} onClick={()=>add(rows)}>Thêm vào {fixed?'nhóm':'bảng'}</button></div></>
}

