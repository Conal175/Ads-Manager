'use client';
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';

type DriveFile={id:string;name:string;mimeType:string;path:string;sizeBytes:string|null;modifiedTime:string|null};
type Folder={id:string;name:string};
export type PostMediaChoice={source:'device';file:File}|{source:'drive';file:DriveFile;productId:string;folderId:string};

function LocalMedia({file}:{file:File}){
 const [url,setUrl]=useState('');
 useEffect(()=>{const value=URL.createObjectURL(file);setUrl(value);return()=>URL.revokeObjectURL(value);},[file]);
 if(!url)return null;
 return file.type.startsWith('image/')?<img src={url} alt={`Xem trước ${file.name}`} className="max-h-48 max-w-full rounded object-contain"/>:<video src={url} controls preload="metadata" className="max-h-48 max-w-full rounded"/>;
}
/** Only load thumbnails while their cards are near the visible list. */
function DrivePreview({file,url}:{file:DriveFile;url:string}){
 const wrapper=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const [visible,setVisible]=useState(false),[error,setError]=useState(false),[playing,setPlaying]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>{const element=wrapper.current;if(!element)return;const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{rootMargin:'100px'});observer.observe(element);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!visible){setPlaying(false);setReady(false);}},[visible]);
 const isVideo=file.mimeType==='video/mp4',supported=isVideo||file.mimeType==='image/jpeg'||file.mimeType==='image/png'||file.mimeType==='image/webp';
 function start(){const v=video.current;if(v)void v.play().then(()=>setPlaying(true)).catch(()=>setError(true));}
 return <div ref={wrapper} className="relative flex aspect-video max-h-28 items-center justify-center overflow-hidden rounded bg-slate-100">
  {!supported?<span className="p-2 text-xs text-slate-600">Định dạng không hỗ trợ xem trước</span>:error?<span role="status" className="p-2 text-xs text-slate-600">Không tải được hình xem trước</span>:visible?(isVideo?<><video ref={video} src={url} preload="metadata" controls={playing} playsInline onLoadedMetadata={e=>{const v=e.currentTarget;if(v.paused&&Number.isFinite(v.duration)&&v.duration>0){try{v.currentTime=Math.min(0.1,v.duration/2);}catch{}}}} onLoadedData={()=>setReady(true)} onSeeked={()=>setReady(true)} onPause={()=>setPlaying(false)} onError={()=>setError(true)} className="h-full w-full object-contain"/>{!playing&&<button type="button" onClick={start} aria-label={`Phát video ${file.name}`} className="absolute inset-0 flex items-center justify-center bg-black/10 text-white"><span className="rounded-full bg-black/70 px-4 py-3">▶</span><span className="sr-only">Phát video</span></button>}{!ready&&<span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/70 px-1 text-xs text-white">Đang tải hình…</span>}</>:<img src={url} alt={`Xem trước ${file.name}`} loading="lazy" onError={()=>setError(true)} className="h-full w-full object-contain"/>):<span className="text-xs text-slate-500">Đang tải xem trước…</span>}
 </div>;
}
type DriveBrowser={products:Folder[];folders:Folder[];files:DriveFile[];product:string;folder:string;busy:boolean;notice:string;setNotice:(message:string)=>void;loadProducts:()=>Promise<void>;loadFolders:(id:string)=>Promise<void>;setFolder:(id:string)=>void;scan:()=>Promise<void>};
const DriveBrowserContext=createContext<DriveBrowser|null>(null);
/** One browser per composer: shared navigation, never shared post selections. */
export function PostDriveBrowserProvider({children}:{children:ReactNode}){
 const [products,setProducts]=useState<Folder[]>([]),[folders,setFolders]=useState<Folder[]>([]),[files,setFiles]=useState<DriveFile[]>([]);
 const [product,setProduct]=useState(''),[folder,setFolderState]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function call(body:object){const res=await fetch('/api/meta/page-publish/drive-folders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});const data=await res.json();if(!res.ok)throw new Error(data.error||'Không thể đọc Drive.');return data;}
 async function loadProducts(){setBusy(true);setNotice('');try{const data=await call({action:'folders'});setProducts(data.folders);setProduct('');setFolderState('');setFolders([]);setFiles([]);setNotice(data.folders.length?'Chọn thư mục.':'Không có thư mục.');}catch(e){setNotice(e instanceof Error?e.message:'Không thể đọc Drive.');}finally{setBusy(false);}}
 async function loadFolders(id:string){setProduct(id);setFolderState('');setFolders([]);setFiles([]);if(!id)return;setBusy(true);setNotice('');try{const data=await call({action:'folders',productId:id});setFolders(data.folders);}catch(e){setNotice(e instanceof Error?e.message:'Không thể đọc thư mục.');}finally{setBusy(false);}}
 function setFolder(id:string){setFolderState(id);setFiles([]);}
 async function scan(){setBusy(true);setFiles([]);setNotice('');try{const data=await call({action:'files',productId:product,folderId:folder});setFiles(data.files);setNotice(`${data.files.length} file ảnh/video. Danh sách dùng chung cho các bài; mỗi bài chọn media riêng. Nhấn video để phát.${data.warnings?.length?` Có ${data.warnings.length} cảnh báo khi quét.`:''}`);}catch(e){setNotice(e instanceof Error?e.message:'Không thể đọc file Drive.');}finally{setBusy(false);}}
 return <DriveBrowserContext.Provider value={{products,folders,files,product,folder,busy,notice,setNotice,loadProducts,loadFolders,setFolder,scan}}>{children}</DriveBrowserContext.Provider>;
}
export function PostMediaSelector(props:{choices:PostMediaChoice[];onChange:(next:PostMediaChoice[])=>void}){
 const shared=useContext(DriveBrowserContext);
 return shared?<PostMediaSelectorBody {...props} browser={shared}/>:<PostDriveBrowserProvider><PostMediaSelector {...props}/></PostDriveBrowserProvider>;
}
function PostMediaSelectorBody({choices,onChange,browser}:{choices:PostMediaChoice[];onChange:(next:PostMediaChoice[])=>void;browser:DriveBrowser}){
 const {products,folders,files,product,folder,busy,notice,setNotice,loadProducts,loadFolders,setFolder,scan}=browser;
 const [target,Target]=useState(''),[finding,Find]=useState(false);
 useEffect(()=>{Target(new URLSearchParams(location.search).get('media')||'')},[]);
 async function fromLibrary(){
  Find(true);
  try{
   const res=await fetch('/api/creatives');
   const file=(await res.json()).creatives.find((x:{driveFileId:string})=>x.driveFileId===target);
   if(!file)throw Error('Không tìm thấy file trong kho.');
   async function get(body:object){const r=await fetch('/api/meta/page-publish/drive-folders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Không đọc được thư mục Drive.');return r.json()}
   const [prod,dir]=file.driveFolderPath.split('/');
   const match=(folders:Folder[],name:string)=>{const options=folders.filter(f=>f.name===name);if(options.length!==1)throw Error('Hãy chọn thư mục Drive thủ công cho '+file.fileName);return options[0].id};
   const productId=match((await get({action:'folders'})).folders,prod);
   const folderId=match((await get({action:'folders',productId})).folders,dir);
   const f:DriveFile|undefined=(await get({action:'files',productId,folderId})).files.find((x:DriveFile)=>x.id===target);
   if(!f||!Number(f.sizeBytes)||!(f.mimeType==='video/mp4'&&Number(f.sizeBytes)<100000000||['image/png','image/jpeg'].includes(f.mimeType)&&Number(f.sizeBytes)<=3000000))throw Error('Kiểm tra lại file, định dạng và dung lượng trên Drive.');
   onChange([{source:'drive',file:f,productId,folderId}]);setNotice('Đã chọn '+f.name);
  }catch(e){setNotice((e as Error).message)}finally{Find(false)}
 }
 function addDevice(list:FileList|null){if(!list)return;const file=list[0];if(!file)return;if(!['image/jpeg','image/png','video/mp4'].includes(file.type)||file.size>3_000_000||file.size===0){setNotice('Chỉ hỗ trợ một file JPEG, PNG hoặc MP4 tối đa 3 MB.');return;}setNotice('');onChange([{source:'device',file}]);}
 return <div className="space-y-3 rounded-lg border p-3"><h3 className="font-semibold text-sm">Ảnh và video cho bài viết</h3>{target&&<button type="button" disabled={busy||finding} onClick={fromLibrary}>{finding?"Đang xác minh…":"Dùng file đã chọn từ Thư viện"}</button>}<label className="block text-sm">Chọn từ thiết bị<input type="file" accept="image/jpeg,image/png,video/mp4" className="mt-2 block w-full text-sm" onChange={e=>{addDevice(e.target.files);e.target.value='';}}/></label>
 <details><summary className="cursor-pointer text-sm font-semibold">Chọn từ Google Drive đã kết nối</summary><div className="mt-2 space-y-2"><button type="button" disabled={busy} onClick={loadProducts} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{products.length?'Làm mới thư mục Drive':'Tải thư mục Drive'}</button><select aria-label="Thư mục Drive" value={product} onChange={e=>loadFolders(e.target.value)} disabled={busy} className="block w-full rounded border p-2 text-sm"><option value="">Chọn thư mục</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select aria-label="Thư mục media Drive" value={folder} onChange={e=>setFolder(e.target.value)} disabled={busy||!product} className="block w-full rounded border p-2 text-sm"><option value="">Chọn thư mục media</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select><button type="button" disabled={busy||!folder} onClick={scan} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{busy?'Đang tải…':files.length?'Làm mới ảnh/video':'Tìm ảnh/video'}</button>{notice&&<p role="status" className="text-sm text-slate-600">{notice}</p>}<div className="grid max-h-[25rem] grid-cols-[repeat(auto-fill,minmax(140px,180px))] gap-3 overflow-auto">{files.map(f=>{const bytes=Number(f.sizeBytes),selectable=Number.isSafeInteger(bytes)&&bytes>0&&((f.mimeType==='video/mp4'&&bytes<100_000_000)||((f.mimeType==='image/jpeg'||f.mimeType==='image/png')&&bytes<=3_000_000));const previewUrl=`/api/meta/page-publish/drive-preview?${new URLSearchParams({product,folder,file:f.id})}`;return <div key={f.id} className="space-y-2 rounded border p-2 text-sm"><DrivePreview file={f} url={previewUrl}/><label className="flex items-start gap-2"><input type="checkbox" disabled={!selectable} checked={choices.some(c=>c.source==='drive'&&c.file.id===f.id)} onChange={e=>onChange(e.target.checked?[{source:'drive',file:f,productId:product,folderId:folder}]:[])}/><span className="break-all">{f.name} · {f.path}{!selectable&&<span className="block text-xs text-amber-800">{f.mimeType==='image/webp'?'WebP chỉ xem trước, chưa thể đăng.':'Không hỗ trợ đăng định dạng hoặc kích thước này.'}</span>}</span></label></div>;})}</div></div></details>
 {choices.length>0&&<ul className="space-y-2">{choices.map((c,i)=><li key={c.source==='drive'?`drive-${c.file.id}`:`device-${i}`} className="rounded bg-slate-50 p-2 text-sm"><div className="flex justify-between gap-2"><span className="break-all">{c.file.name} · {c.source==='drive'?'Google Drive':'Thiết bị'}</span><button type="button" onClick={()=>onChange(choices.filter((_,j)=>j!==i))} className="text-red-700 underline">Bỏ</button></div>{c.source==='device'?<LocalMedia file={c.file}/>:<p className="text-xs text-slate-500">Drive: {c.file.path}.</p>}</li>)}</ul>}
 <p className="text-xs text-amber-800">Một ảnh hoặc video từ thiết bị tối đa 3 MB; video MP4 từ Drive dưới 100 MB. Bản nháp chỉ lưu văn bản; chưa đăng Meta khi xem lại.</p></div>;
}

