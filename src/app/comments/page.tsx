'use client';
import {useEffect,useState,useRef} from 'react';
import type {Limits} from '@/lib/seed-control';
import {timingError,offsetFor,adjustWait} from '@/lib/seed-timing';
import {uniquePosts} from '@/lib/seed-input';
import '@/components/resources.css';
type Step={message:string;attachment:string;delay:number};
type Target={id:string;title:string;url?:string;ads?:string[]};
type Ad={page:string;ad:string;campaign:string;grp:string;name:string;account:string};
type RecordRow={ref:string;kind:string;updated_at:string;data:{stage?:string;name:string;spacing?:number;steps?:Step[];post:string;state:string;message:string;attachment?:string;result?:string;when:string;error?:string}};
const blank=():Step=>({message:'',attachment:'',delay:0});
const status:Record<string,string>={rejected:'Meta từ chối',done:'Đã gửi',sending:'Đang gửi',queued:'Đã lên lịch',verify:'Cần đối chiếu',cancelled:'Đã hủy'};
async function api(action:string,params:object={}){
 const r=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...params,action})});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Không thể kết nối.');return d
}
export default function Seeding(){
 const [tab,T]=useState(0),[source,S]=useState(0),[page,P]=useState(''),[pages,Pages]=useState<{id:string;name:string}[]>([]),[ads,Ads]=useState<Ad[]>([]),[account,A]=useState(''),[raw,R]=useState(''),[rows,Rows]=useState<Target[]>([]),[picked,Pick]=useState<string[]>([]),[query,Q]=useState(''),[after,Next]=useState(''),[records,History]=useState<RecordRow[]>([]),[cron,Cron]=useState(false),[steps,Steps]=useState<Step[]>([blank()]),[name,N]=useState(''),[time,Time]=useState(''),[note,Note]=useState(''),[busy,B]=useState(false),[log,Log]=useState<string[]>([]),[ready,Ready]=useState(false);
 const [info,Info]=useState<Limits|null>(null),[daily,Daily]=useState('');
 async function control(target:'page'|'all'|'daily'){
  if(!info)return;
  const paused=target==='all'?!info.stopped:!info.paused;
  if(target!=='daily'&&!confirm((paused?'Tạm dừng':'Tiếp tục')+(target==='all'?' lịch của tất cả Fanpage?':' lịch của Trang này?')+(paused?' Lượt đang gửi có thể hoàn tất.':' Các lượt quá hạn sẽ được xử lý lại.')))return;
  await api('control',{page,target,paused,daily:Number(daily),confirmed:true});
  Daily('');await history(page);Note('Đã cập nhật cài đặt Seeding.');
 }
 const [spacing,Spacing]=useState(10);
 const [past,Past]=useState<string[]>([]),[offset,Offset]=useState(0),[moreHistory,MoreHistory]=useState(false);
 const [fullAds,FullAds]=useState(false);
 const sequence=useRef(0);
 const live=useRef(''),lock=useRef(false);
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;B(true);Note('');try{await fn()}catch(e){Note((e as Error).message)}finally{lock.current=false;B(false)}}
 async function history(id:string,view=tab,skip=0){
  if(!/^\d{1,30}$/.test(id))return;
  const seq=++sequence.current;
  const data=await api('records',{page:id,view:view===2?'history':'templates',offset:skip});
  if(live.current!==id||seq!==sequence.current)return;
  History(old=>[...old.filter(x=>x.kind!==(view===2?'comment':'template')),...data.items]);
  if(view===2){Offset(skip);MoreHistory(data.more)}
  Info(data.info);Cron(data.cron);Ready(true)
 }
 async function previous(ids:string[]){
  const posts:string[]=[];
  for(let i=0;i<ids.length;i+=250)posts.push(...(await api('seen',{page,posts:ids.slice(i,i+250)})).posts);
  Past(posts);return new Set(posts);
 }
 function reset(){Rows([]);Pick([]);Next('');Q('');Log([]);Note('')}
 function choose(id:string){if(id===live.current)return;live.current=id;P(id);Info(null);Daily('');reset();R('');History([]);Offset(0);MoreHistory(false);Past([]);Ready(false);Steps([blank()]);Spacing(10);N('');Time('');Cron(false)}
 useEffect(()=>{
  let active=true;const p=new URLSearchParams(location.search),items=p.get('items')?.split(',').filter(Boolean);
  const id=p.get('page')||'',targets=p.get('posts')||'',ad=p.get('ad');
  if(id)choose(id);
  if(targets||ad)R(ad?'ad:'+ad:targets.split(',').join('\n'));
  if(items)S(1);
  api('pages').then(r=>{if(active)Pages(r.pages)}).catch(()=>{if(active)Note('Chưa tải được danh sách. Có thể nhập Page ID.')});
  if(items||p.has('history'))api('completed',{items,ad:items?undefined:p.get('history')}).then(d=>{
   if(!active)return;const list:Ad[]=d.items;Ads(list);
   const old=list.find(a=>a.ad===p.get('history'));
   if(old){choose(old.page);R('ad:'+old.ad);S(0)}
   else if(items&&list.length){
    choose(list[0].page);R(list.filter(x=>x.page===list[0].page).map(x=>'ad:'+x.ad).join('\n'));S(0);
    Note('Đã nhận '+list.length+' quảng cáo. Kiểm tra bài theo từng Fanpage trước khi gửi.'+(list.length!==items.length?' Có mục chưa khớp lịch sử.':''));
   }else if(items)Note('Không tìm thấy quảng cáo đã hoàn thành của bạn.');
  }).catch(()=>{if(active)Note('Không tải được lịch sử Launcher.')});
  return()=>{active=false}
 },[]);
 useEffect(()=>{
  if(source!==1||fullAds||new URLSearchParams(location.search).has('items'))return;
  let active=true;
  api('completed').then(d=>{if(active){Ads(d.items);FullAds(true)}}).catch(()=>{if(active)Note('Không tải được lịch sử Launcher.')});
  return()=>{active=false}
 },[source,fullAds]);
 useEffect(()=>{if(!page)return;const t=setTimeout(()=>history(page,tab).catch(()=>Note('Không đọc được dữ liệu. Hãy làm mới.')),350);return()=>clearTimeout(t)},[page,tab]);
 const jobs=records.filter(x=>x.kind==='comment'),templates=records.filter(x=>x.kind==='template');
 const seen=(id:string)=>past.includes(id);
 useEffect(()=>{
  if(tab!==2||offset||!page||busy||info?.paused||info?.stopped||!jobs.some(j=>j.data.state==='sending'||j.data.state==='queued'))return;
  const next=Math.min(...jobs.map(j=>j.data.state==='sending'?Date.now():j.data.state==='queued'?Date.parse(j.data.when):Infinity));
  const t=setTimeout(()=>{if(!lock.current&&document.visibilityState==='visible')void history(page,2).catch(()=>Note('Hãy làm mới lịch sử.'))},Math.max(60000,Math.min(86400000,next-Date.now()+15000)));
  const visible=()=>{if(!lock.current&&document.visibilityState==='visible'&&next<=Date.now())void history(page,2).catch(()=>Note('Hãy làm mới lịch sử.'))};
  document.addEventListener('visibilitychange',visible);
  return()=>{clearTimeout(t);document.removeEventListener('visibilitychange',visible)};
 },[tab,offset,page,records,info,busy]);
 const shown=rows.filter(x=>[x.title,x.id,...x.ads||[]].join(' ').toLowerCase().includes(query.toLowerCase()));
 async function resolve(){
  const inputs=[...new Set(raw.split(/\n/).map(x=>x.trim()).filter(Boolean))];
  if(!inputs.length||inputs.length>100)throw Error('Nhập 1–100 dòng.');
  const ok:Target[]=[],errors:string[]=[];Rows([]);Pick([]);Log([]);
  for(const [i,input] of inputs.entries()){
   Note('Đang kiểm tra '+(i+1)+'/'+inputs.length);
   try{ok.push(await api('resolve',{page,input}))}catch(e){errors.push('Dòng '+(i+1)+' · '+(e as Error).message)}
  }
  const unique=uniquePosts(ok),known=await previous(unique.map(x=>x.id));Rows(unique);Pick(unique.filter(x=>!known.has(x.id)).map(x=>x.id));Log(errors);Note(unique.length+' bài xác minh · '+(ok.length-unique.length)+' trùng · '+errors.length+' cần kiểm tra')
 }
 async function list(more=false){
  const d=await api(source===1?'ads':'posts',{page,account:account.trim().replace(/^act_/,''),after:more?after:''});
  const byId=new Map((more?rows:[]).map(r=>[r.id,r]));
  for(const x of d.items as Target[])byId.set(x.id,{...x,ads:[...new Set([...(byId.get(x.id)?.ads||[]),...x.ads||[]])]});
  await previous([...byId.keys()]);Rows([...byId.values()]);if(!more)Pick([]);Next(d.after||'');Note(byId.size+' bài riêng biệt trên Trang')
 }
 function change(i:number,patch:Partial<Step>){Steps(steps.map((x,j)=>i===j?{...x,...patch}:x))}
 function useTemplate(t:RecordRow){Time('');Spacing(t.data.spacing??10);N(t.data.name);Steps(t.data.steps||[{...blank(),message:t.data.message}]);T(0);Note('Đã nạp mẫu. Kiểm tra nội dung và giờ gửi.')}
 const count=picked.length*steps.length;
 const invalid=timingError(steps,spacing,tab===0?picked.length:1);
 const preview=(mins:number)=>tab===0&&time&&Number.isFinite(Date.parse(time))?new Date(Date.parse(time)+mins*60000).toLocaleString('vi-VN'):mins?'Sau '+mins+' phút':'Ngay khi xác nhận';
 const last=offsetFor(steps,spacing,Math.max(0,picked.length-1),steps.length-1);
 async function send(){
  if(invalid)throw Error(invalid);

  if(!ready||!count||count>100)throw Error('Chọn bài và giới hạn 100 lượt mỗi lần xác nhận.');
  if(steps.some(s=>!s.message.trim()||!Number.isInteger(s.delay)||s.delay<0||s.delay>43200||s.attachment&&!/^https:\/\//.test(s.attachment))||new Set(steps.map(x=>x.message.trim()+'|'+x.attachment)).size<steps.length)throw Error('Kiểm tra nội dung trống, trùng lặp, số phút hoặc URL ảnh HTTPS.');
  if((time||last)&&!cron)throw Error('Hệ thống chưa bật hẹn giờ.');
  if(time&&!(Date.parse(time)>Date.now()))throw Error('Chọn giờ trong tương lai.');
  if(!confirm('Gửi công khai bằng '+(pages.find(x=>x.id===page)?.name||'Trang')+' ('+page+') kể cả khi chiến dịch tắt?\n'+picked.join(', ')+'\n'+count+' lượt · '+(time||'Từ lúc xác nhận')+' · Nghỉ giữa bài '+spacing+' phút · Lượt cuối dự kiến '+preview(last)+'\n'+steps.map((s,i)=>(i+1)+'. +'+s.delay+' phút · '+s.message+' '+s.attachment).join('\n')))return;
  const output:string[]=[];Log([]);const start=time?Date.parse(time):Date.now();
  const batch=crypto.randomUUID();
  for(const [j,post] of picked.entries()){
   for(const [i,s] of steps.entries()){
    const delay=offsetFor(steps,spacing,j,i);
    const gap=i?s.delay-steps[i-1].delay:j?spacing:0;
    const when=time||delay?new Date(start+delay*60000).toISOString():'';
    try{await api('submit',{page,post,operation:'send',message:s.message,attachment:s.attachment,when,batch,gap,position:j*steps.length+i,confirmed:true,channel:'seed2'});output.push(post+' · '+(i+1)+(when?' · Đã lên lịch':' · Đã gửi'))}
    catch(e){output.push(post+' · '+(i+1)+' · '+(e as Error).message+' Đã dừng các bước còn lại của bài.');break}
    Note('Đã xử lý '+output.length+'/'+count)
   }
   Log([...output])
  }
  Pick([]);await previous(rows.map(x=>x.id));Note('Đã kết thúc lượt xử lý. Xem chi tiết bên dưới và trong Lịch & lịch sử.');await history(page)
 }
 const editor=<section className="rv-panel space-y-3"><h2>Nội dung bình luận</h2>
 <div className="rv-row"><select aria-label="Dùng mẫu" value="" onChange={e=>{const x=templates.find(t=>t.ref===e.target.value);if(x)useTemplate(x)}}><option value="">Chọn mẫu của Trang</option>{templates.map(x=><option value={x.ref} key={x.ref}>{x.data.name}</option>)}</select><input placeholder="Tên mẫu" value={name} onChange={e=>N(e.target.value)}/></div>
 <div className="rv-line space-y-2"><h3>Thời gian Seeding</h3>
 <p className="rv-muted">Lưu thời gian chờ cùng mẫu. Mỗi bài chạy hết các bước rồi mới đến bài tiếp theo.</p>
 <label>Nghỉ giữa hai bài (phút) <input type="number" className="w-24" min={1} max={43200} value={spacing} onChange={e=>Spacing(Number(e.target.value))}/></label>
 {invalid?<p role="alert">{invalid}</p>:<p className="rv-link">Bài đầu · {steps.map(x=>preview(x.delay)).join(' → ')}{tab===0&&picked.length>1?' · Lượt cuối dự kiến '+preview(last):''}</p>}
 </div>
 {steps.map((s,i)=><div className="rv-line space-y-2" key={i}><div className="rv-row"><b>Bước {i+1}</b><label>{i?'Chờ sau bước trước (phút)':'Chờ trước khi gửi (phút)'} <input type="number" min={i?1:0} max={43200} className="w-24" value={s.delay-(i?steps[i-1].delay:0)} onChange={e=>Steps(adjustWait(steps,i,Number(e.target.value)))}/></label><button disabled={steps.length===1} onClick={()=>Steps(steps.filter((_,j)=>i!==j))}>Bỏ</button></div>
 <textarea placeholder="Thông tin bổ sung bằng Fanpage chính thức" maxLength={3000} value={s.message} onChange={e=>change(i,{message:e.target.value})}/>
 <input className="w-full" type="url" placeholder="Link ảnh công khai HTTPS (tùy chọn)" value={s.attachment} onChange={e=>change(i,{attachment:e.target.value})}/></div>)}
 <div className="rv-row"><button disabled={steps.length>=10} onClick={()=>Steps([...steps,{...blank(),delay:steps[steps.length-1].delay+10}])}>+ Bình luận</button><button disabled={!page||!name.trim()||!!timingError(steps,spacing)} onClick={()=>run(async()=>{await api('bundle',{page,name,steps,spacing});await history(page);Note('Đã lưu mẫu mới cho Trang.')})}>Lưu mẫu mới</button></div>
 {tab===0&&<><label>Bắt đầu theo giờ thiết bị <input disabled={!cron} type="datetime-local" value={time} onChange={e=>Time(e.target.value)}/></label><p className="rv-muted">{cron?'Để trống để tính thời gian chờ từ lúc xác nhận. Lịch chạy trên máy chủ kể cả khi tắt máy. Lượt quá hạn vẫn giữ khoảng cách giữa các bước.':'Chọn Fanpage để tải lịch.'}</p></>}</section>;
 return <main className="resourceV2"><fieldset disabled={busy} className="min-w-0"><div className="rv-row"><h1>Seeding</h1>{['Trình Seeding','Mẫu','Lịch & lịch sử'].map((s,i)=><button key={s} aria-pressed={tab===i} onClick={()=>{T(i);Note('')}}>{s}</button>)}</div>
 <div className="rv-row rv-panel"><b>Fanpage</b><select aria-label="Chọn Fanpage" value={page} onChange={e=>choose(e.target.value)}><option value="">Chọn Fanpage</option>{pages.map(p=><option value={p.id} key={p.id}>{p.name} · {p.id}</option>)}</select><input placeholder="Hoặc nhập ID Trang" value={page} onChange={e=>choose(e.target.value.replace(/\D/g,''))}/><button disabled={!page} onClick={()=>run(async()=>{await history(page);if(rows.length)await previous(rows.map(x=>x.id))})}>Làm mới lịch sử</button><button disabled={!page} onClick={()=>run(async()=>Note((await api('permissions',{page})).lines.join('\n')))}>Kiểm tra quyền Trang</button></div>
 {info&&ready&&<section className="rv-panel space-y-2">
 <div className="rv-row"><b>{info.stopped?'Đã dừng toàn bộ':info.paused?'Trang đang tạm dừng':info.used>=info.daily?'Đã đạt giới hạn hôm nay':'Lịch nền 24/7'}</b>
 <span>Hôm nay · {info.used}/{info.daily} lượt</span>
 <label>Giới hạn mỗi ngày <input type="number" min={1} max={1000} className="w-24" value={daily||String(info.daily)} onChange={e=>Daily(e.target.value)}/></label>
 <button disabled={!daily||!Number.isInteger(Number(daily))||Number(daily)<1||Number(daily)>1000} onClick={()=>run(()=>control('daily'))}>Lưu giới hạn</button>
 <button onClick={()=>run(()=>control('page'))}>{info.paused?'Tiếp tục Trang':'Tạm dừng Trang'}</button>
 <button onClick={()=>run(()=>control('all'))}>{info.stopped?'Tiếp tục tất cả':'Tạm dừng tất cả'}</button></div>
 <p className="rv-muted">Tính cả lượt đang gửi và cần đối chiếu. Đặt lại lúc 00:00 giờ Việt Nam. Khi đạt giới hạn, lịch chờ sang ngày sau. Sau khi tiếp tục, lịch có thể chờ thêm 5 phút.</p>
 </section>}
 {note&&<p role="status" className="rv-msg">{note}</p>}
 {tab===0?<><div className="rv-cols"><section className="rv-panel space-y-3"><div className="rv-row">{['Link / ID','Bài quảng cáo','Bài Fanpage'].map((s,i)=><button key={s} aria-pressed={source===i} onClick={()=>{S(i);reset()}}>{s}</button>)}</div>
 {source===0?<><textarea value={raw} onChange={e=>{reset();R(e.target.value)}} placeholder="Mỗi dòng một link Facebook /posts/ID, permalink, PageID_PostID, Post ID hoặc ad:ID"/><button className="rv-primary" disabled={!page||!raw.trim()} onClick={()=>run(resolve)}>Kiểm tra bài</button></>:<>
 {source===1&&<><input value={account} onChange={e=>{reset();A(e.target.value)}} placeholder="ID tài khoản quảng cáo"/>
 <details open><summary>Chọn lại từ Launcher ({ads.length})</summary><div className="rv-list">{ads.map(a=><div className="rv-line" key={a.ad}><button onClick={()=>{choose(a.page);reset();S(0);R('ad:'+a.ad)}}>{a.campaign} / {a.grp} · {a.name}</button></div>)}</div></details></>}
 <button disabled={!page||source===1&&!account} onClick={()=>run(()=>list())}>Tải bài viết</button>{after&&<button onClick={()=>run(()=>list(true))}>Tải thêm</button>}</>}
 {!!rows.length&&<><div className="rv-row"><input placeholder="Tìm bài, tên, ID" value={query} onChange={e=>Q(e.target.value)}/><button onClick={()=>Pick(shown.filter(x=>!seen(x.id)).map(x=>x.id))}>Chọn bài chưa có lịch sử</button><button onClick={()=>Pick([])}>Bỏ chọn</button></div>
 <div className="rv-list">{shown.map(x=><div key={x.id} className="rv-line"><label><input type="checkbox" checked={picked.includes(x.id)} onChange={e=>Pick(e.target.checked?[...picked,x.id]:picked.filter(id=>id!==x.id))}/> {x.title}</label><br/><small>{x.id} · {seen(x.id)?'Có lịch sử':'Chưa thấy lịch sử'} {x.ads?.join(' · ')}</small> <a className="rv-link" href={x.url||'https://www.facebook.com/'+x.id} target="_blank" rel="noreferrer">Xem bài ↗</a></div>)}</div></>}
 {log.map((x,i)=><p className="rv-line" key={i}>{x}</p>)}</section>{editor}</div>
 <div className="rv-row rv-foot"><strong>{picked.length} bài · {steps.length} bình luận/bài · {count} lượt</strong><button className="rv-primary" disabled={!ready||!count||busy||!!invalid} onClick={()=>run(send)}>Xem lại và xác nhận</button></div></>:tab===1?<div className="rv-cols"><section className="rv-panel"><h2>Mẫu theo Fanpage</h2>{!templates.length&&<p>Chọn Trang hoặc lưu mẫu đầu tiên.</p>}{templates.map(t=><div key={t.ref} className="rv-line"><b>{t.data.name} · {t.data.steps?.length||1} bước</b><p>{t.data.message}</p><p className="rv-muted">{(t.data.steps||[blank()]).map(x=>'+'+x.delay+' phút').join(' → ')} · Nghỉ giữa bài {t.data.spacing??10} phút</p><button onClick={()=>useTemplate(t)}>Dùng mẫu</button></div>)}</section>{editor}</div>:<section className="rv-panel"><h2>Lịch và lịch sử · Trang {1+offset/25}</h2><div className="rv-row"><button disabled={!offset} onClick={()=>run(()=>history(page,2,offset-25))}>Trước</button><button disabled={!moreHistory} onClick={()=>run(()=>history(page,2,offset+25))}>Sau</button><small>25 lượt mỗi trang · Giờ Việt Nam</small></div>{!jobs.length&&<p>Chưa có tác vụ cho Trang đã chọn.</p>}{jobs.map(({ref,data:d})=><div key={ref} className="rv-line"><b>{status[d.state]||d.state} · {new Date(d.when).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</b> · {d.post}<p>{d.message}</p>{d.attachment&&<small>{d.attachment}</small>} {d.error&&<p>{d.stage} · {d.error}</p>}<button onClick={()=>run(async()=>Note((await api('audit',{page,post:d.post})).lines.join('\n')))}>Đối chiếu bài với Meta</button>{d.result&&<a className="rv-link" href={'https://facebook.com/'+d.post+'?comment_id='+d.result.split('_').pop()} target="_blank" rel="noreferrer">Comment ID {d.result} ↗</a>} {d.state==='queued'&&<button onClick={()=>{if(confirm('Hủy lịch đã chọn?'))void run(async()=>{await api('cancel',{page,id:ref,confirmed:true});await history(page)})}}>Hủy lịch</button>}</div>)}</section>}
 </fieldset></main>
}
