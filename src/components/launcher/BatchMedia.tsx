import React,{useEffect,useState} from 'react';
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
export function BatchMedia({base,media,add}:{base:Draft;media:CreativeDTO[];add:(v:Entry[])=>void}){
 const [titles,setTitles]=useState('');
 const [chosen,pick]=useState<number[]>([]),[query,search]=useState(''),[status,filter]=useState(''),[content,write]=useState(''),[cross,mix]=useState(false);
 const [per,divide]=useState(5),[groups,split]=useState(10),[account,setAccount]=useState(single(base.adAccountIds[0]||'')),[goal,choose]=useState('');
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
 const selected=chosen.map(id=>videos.find(m=>m.id===id)!);
 const texts=content.split(/\n\s*---\s*\n/).map(t=>t.trim()).filter(Boolean);
 const count=selected.length*(cross&&texts.length?texts.length:1)*base.adAccountIds.length;
 const plan=count>0&&count<=50&&Number.isInteger(per)&&Number.isInteger(groups)&&per>=1&&groups>=1?distribute(base,selected,texts,cross,per,groups):[];
 const headlines=titles.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const rows=image?plan.map(r=>({...r,p:{...r.p,flowType:'flow2_post_id',creativeId:undefined,effectiveObjectStoryId:posts[r.p.creativeId!]||'',primaryText:'',headline:'',messagePresetCode:'',metaResources:r.p.metaResources.filter(t=>t.kind==='audiences'||t.kind==='pixels')}})):headlines.length?plan.map((row,i)=>({...row,p:{...row.p,headline:headlines[i%headlines.length]}})):plan;
 const summary=totals(rows);
 return <>
 <div className="bar"><select aria-label="Định dạng" value={+image} onChange={e=>{mode(!!+e.target.value);pick([]);write('');mix(false)}}><option value="0">Video</option><option value="1">Ảnh · Bài có sẵn</option></select><input type="search"  placeholder="Tìm mã, tên, hook" value={query} onChange={e=>search(e.target.value)}/>
 <select aria-label="Vòng đời" value={status} onChange={e=>filter(e.target.value)}><option value="">Mọi trạng thái</option>{Object.entries(LIFECYCLE_LABELS).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}<option value="good">Có bài hiệu quả</option></select>
 <select aria-label="Tài khoản tham chiếu" value={account} onChange={e=>{choose('');setAccount(e.target.value)}}>{base.adAccountIds.map(single).map(k=><option key={k}>{k}</option>)}</select>
 <select aria-label="Kết quả" value={goal} onChange={e=>choose(e.target.value)}><option value="">Mọi loại kết quả</option>{[...new Set(records.map(x=>x.objective).filter(Boolean))].map(g=><option key={g}>{g}</option>)}</select></div>
 <small>{period} · {base.productCode} · {chosen.length} đã chọn</small>
 {image&&<p>Chọn bài ảnh đã đăng trên Fanpage {base.pageMetaId||'(chưa chọn)'}. Meta giữ nội dung gốc.</p>}
 <div className="mediaList">{videos.filter(m=>[m.fileName,m.creativeCode,m.hookAngle].join(' ').toLowerCase().includes(query.toLowerCase())).map(m=>{
 const ids=m.mediaCache.filter(c=>single(c.adAccountMetaId)===account).map(c=>c.metaVideoId);
 const stats=records.filter(x=>(!goal||x.objective===goal)&&((x.videoId&&ids.includes(x.videoId))||x.file===m.driveFileId&&!!x.file||!!x.postId&&m.posts.some(p=>p.effectiveObjectStoryId===x.postId)));
 if(status&&(status==='good'?!stats.some(x=>x.grade==='Hiệu quả'):status!==m.lifecycleStatus))return null;
 return <div key={m.id}><label><input type="checkbox" disabled={image&&!posts[m.id]} checked={chosen.includes(m.id)} onChange={e=>pick(e.target.checked?[...chosen,m.id]:chosen.filter(i=>i!==m.id))}/>
 {m.thumbnailUrl&&<img width="54" alt="" src={m.thumbnailUrl}/>} {m.creativeCode} · {m.fileName}</label>
 {image&&<select aria-label={'Chọn bài '+m.creativeCode} value={posts[m.id]||''} onChange={e=>{setPosts({...posts,[m.id]:e.target.value});if(!e.target.value)pick(chosen.filter(v=>v!==m.id))}}>
 <option value="">{available(m).length?'Chọn bài viết':'Chưa có bài trên Trang'}</option>{available(m).map(p=><option key={p.id} value={p.effectiveObjectStoryId}>{p.effectiveObjectStoryId} · {p.primaryText?.slice(0,45)}</option>)}</select>}
 <a target="_blank"  rel="noreferrer" href={'https://drive.google.com/file/d/'+encodeURIComponent(m.driveFileId)+'/view'}>Xem ↗</a>
 <small>{Object.entries(LIFECYCLE_LABELS).find(([k])=>k===m.lifecycleStatus)?.[1].label} · {m.fileSizeMb} MB</small>
 {stats.map(x=><small key={x.id}>{x.name} · {fmt(x.spend)} {x.currency} · {fmt(x.results)} {x.objective} · {fmt(x.value)}/KQ · {x.grade}</small>)}</div>
 })}{!videos.length&&<p>Chưa có media cho sản phẩm này. Kiểm tra Thư viện nội dung.</p>}</div>
 <div className="bar"><label>Bài/nhóm <input type="number" min="1" value={per} onChange={e=>divide(+e.target.value)}/></label>
 <label>Nhóm/chiến dịch <input type="number" min="1" value={groups} onChange={e=>split(+e.target.value)}/></label>
 <select disabled={image} value={+cross} onChange={e=>mix(!!+e.target.value)}><option value="0">Nội dung lần lượt</option><option value="1">Mọi tổ hợp</option></select></div>
 <textarea hidden={image} placeholder="Tiêu đề lần lượt · mỗi dòng một tiêu đề, để trống để giữ tiêu đề gốc" value={titles} onChange={e=>setTitles(e.target.value)}/>
 <textarea hidden={image} placeholder="Giữ nội dung mẫu hoặc nhập các phiên bản cách nhau bằng một dòng ---" value={content} onChange={e=>write(e.target.value)}/>
 <div className="bar"><strong>{count>50?'Tối đa 50 bài/lần':summary.campaigns+' chiến dịch · '+summary.groups+' nhóm · '+rows.length+' bài · '+fmt(summary.budget)+' đ/ngày'+(summary.unknown?' (thiếu ngân sách)':'')}</strong>
 <button className="mint" disabled={!rows.length} onClick={()=>add(rows)}>Thêm vào bảng</button></div></>
}
