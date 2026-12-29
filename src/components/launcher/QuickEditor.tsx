'use client';
import React,{useState} from 'react';
import type {LauncherBuilderFormProps} from './LauncherFormSection';
import {AccountCombobox} from './AccountCombobox';
import {DriveVideoPreviewModal} from '../creatives/CreativeModals';
import {videoReadyForAccounts} from '@/lib/launcher-account-selection';
import {metaObjectives} from '@/lib/launcher-objectives';
import type {AdPresetDTO} from '@/types/domain';

export type QuickOptions={
 templates:AdPresetDTO[];
 apply:(key:string)=>void;
 save:(name:string)=>Promise<boolean>;
 edit:(step:number)=>void;
 targets:(codes:string[])=>void;
};
export function QuickEditor({p,q}:{p:LauncherBuilderFormProps;q:QuickOptions}){
 const [preferred,setPreferred]=useState('');
 React.useEffect(()=>{try{setPreferred(localStorage.getItem('launcher:default:'+p.productCode)||'');}catch{setPreferred('');}},[p.productCode]);
 const [query,setQuery]=useState('');
 const [preview,setPreview]=useState(false);
 const [templateName,setTemplateName]=useState('');
 const [saving,setSaving]=useState(false);
 const [limit,setLimit]=useState(12);
 const s=p.advancedSettings!;
 const change=(values:Partial<typeof s>)=>p.onChangeAdvancedSettings?.({...s,...values});
 const campaign=s.budgetLevel==='campaign';
 const lifetime=campaign?s.budgetType==='lifetime':s.groupPeriod==='lifetime';
 const amount=campaign?s.budgetAmount:lifetime?s.groupTotal:String(p.dailyBudget||'');
 const post=p.flowType==='flow2_post_id';
 const page=p.fanpages.find(x=>x.metaId===p.pageMetaId);
 const selected=p.creativesList.find(x=>String(x.id)===p.creativeId);
 const savedPost=p.postsList.find(x=>x.effectiveObjectStoryId===p.effectiveObjectStoryId);
 const videos=p.creativesList.filter(x=>x.mediaType.toLowerCase()==='video' && (!p.productCode||!x.product||x.product.code===p.productCode) && (x.fileName+' '+x.creativeCode).toLowerCase().includes(query.trim().toLowerCase()));
 const route=(item:typeof videos[number])=>videoReadyForAccounts(item.mediaCache,p.multiAccountIds)?'flow3_video_id':'flow1_drive';
 if(p.activeStep===5)return null;
 if(p.activeStep===3)return <section className="quick-card">
  <h2>Nội dung quảng cáo</h2>
  <div className="quick-switch">{['Tạo quảng cáo mới','Bài viết có sẵn'].map((name,i)=><button key={name} aria-pressed={post===!!i} onClick={()=>p.onChangeFlowType(i?'flow2_post_id':s.metaVideoId?'flow3_video_id':selected?route(selected):'flow1_drive')}>{name}</button>)}</div>
  <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(240px,1fr)]">
   <div className="min-w-0 space-y-4">
   {post?<><label>Bài viết trên Trang<select value={savedPost?.effectiveObjectStoryId||''} onChange={e=>p.onChangeEffectiveObjectStoryId(e.target.value)}><option value="">Chọn bài đã lưu</option>{p.postsList.filter(x=>x.pageMetaId===p.pageMetaId).map(x=><option key={x.id} value={x.effectiveObjectStoryId}>{x.headline||x.primaryText.slice(0,55)||x.effectiveObjectStoryId}</option>)}</select></label>
   <label>Post ID<input placeholder="PageID_PostID" value={p.effectiveObjectStoryId} onChange={e=>p.onChangeEffectiveObjectStoryId(e.target.value.trim())}/></label>{p.metaPostsPanel}</>:<>
   {p.videoPanel&&<details open={!!s.metaVideoId} className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-medium">Dùng video có sẵn trên Meta</summary>{p.videoPanel}</details>}
   <label>Video từ Drive<input type="search" placeholder="Tìm tên hoặc mã video" value={query} onChange={e=>{setQuery(e.target.value);setLimit(12);}}/></label>
   <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto sm:grid-cols-3">
   {videos.slice(0,limit).map(x=><button key={x.id} className="overflow-hidden rounded-lg border p-2 text-left text-xs" aria-pressed={String(x.id)===p.creativeId} onClick={()=>{p.onChangeCreativeId(String(x.id));p.onChangeFlowType(route(x));}}>
    {x.thumbnailUrl?.startsWith('https://')?<img src={x.thumbnailUrl} alt="" referrerPolicy="no-referrer" loading="lazy" className="aspect-video w-full rounded object-cover"/>:<span className="grid aspect-video place-items-center rounded bg-slate-100">▶ {x.durationSec||0}s</span>}
    <strong className="mt-1 block truncate">{x.creativeCode}</strong><span className="block truncate" title={x.fileName}>{x.fileName}</span></button>)}
   {!videos.length&&!s.metaVideoId&&<p className="col-span-full">Không có video phù hợp. Kiểm tra sản phẩm hoặc đồng bộ từ Thư viện nội dung.</p>}
   {videos.length>limit&&<button onClick={()=>setLimit(limit+12)}>Xem thêm</button>}</div>
   {selected?.product && p.productCode && selected.product.code!==p.productCode && <p role="alert">Video thuộc sản phẩm khác. Hãy chọn lại video.</p>}
   <label>Nội dung<textarea rows={4} value={p.primaryText} onChange={e=>p.onChangePrimaryText(e.target.value)}/></label>
   <label>Tiêu đề<input value={p.headline} onChange={e=>p.onChangeHeadline(e.target.value)}/></label>
   <label>Nút hành động<select value={p.ctaType} onChange={e=>p.onChangeCtaType(e.target.value)}><option value="">Chọn nút</option><option value="SEND_MESSAGE">Gửi tin nhắn</option><option value="SHOP_NOW">Mua ngay</option><option value="LEARN_MORE">Tìm hiểu thêm</option></select></label>
   {s.destinationType==='messaging'&&<label>Mẫu tin nhắn<select value={p.messagePresetCode} onChange={e=>p.onChangeMessagePresetCode(e.target.value)}><option value="">Chưa chọn</option>{p.messagePresets.map(x=><option key={x.id} value={x.code}>{x.name}</option>)}</select></label>}</>}
   {p.messagePanel}
   </div>
   <div className="self-start overflow-hidden rounded-xl border border-slate-200 bg-white">
   <div className="p-4"><small>Mô phỏng bảng tin</small><h3 className="font-semibold">{page?.name||p.pageMetaId||'Chưa chọn Fanpage'}</h3><p className="mt-3 whitespace-pre-wrap">{post?savedPost?.primaryText||p.effectiveObjectStoryId:p.primaryText}</p></div>
   {!post&&<button className="block w-full bg-slate-100 p-5" disabled={!selected?.driveFileId} onClick={()=>setPreview(true)}>{s.metaVideoId?'Video Meta · '+s.metaVideoId:selected?'▶ '+selected.fileName:'Chưa chọn video'}</button>}
   <div className="flex flex-wrap justify-between gap-2 p-4"><b>{post?savedPost?.headline:p.headline}</b><span>{post?savedPost?.ctaType:({SEND_MESSAGE:'Gửi tin nhắn',SHOP_NOW:'Mua ngay',LEARN_MORE:'Tìm hiểu thêm'} as Record<string,string>)[p.ctaType]}</span></div>
   </div>
  </div>
  {preview&&<DriveVideoPreviewModal creative={selected||null} onClose={()=>setPreview(false)}/>}
 </section>;
 return <section className="quick-card">
  <div className="flex flex-wrap justify-between gap-2"><h2>Cấu hình chiến dịch</h2><button className="text-blue-700" onClick={()=>q.edit(1)}>Chỉnh sửa nâng cao →</button></div>
  <div className="quick-grid">
   <label>Sản phẩm<select value={p.productCode} onChange={e=>p.onChangeProductCode(e.target.value)}><option value="">Chọn sản phẩm</option>{p.productsList.map(x=><option key={x.id} value={x.code}>{x.name}</option>)}</select></label>
   <label>Mẫu chiến dịch<select value="" onChange={e=>q.apply(e.target.value)}><option value="">{metaObjectives.find(x=>x[0]===p.objective)?.[1]||p.objective} · {s.locations||'Tùy chỉnh'}</option><option value="message">Mông Cổ · Messenger</option><option value="web">Mông Cổ · Doanh số website</option>{q.templates.filter(x=>x.configJson?.productCode===p.productCode).map(x=><option key={x.id} value={x.code}>{x.name}</option>)}</select></label>
   <div><strong>Tài khoản quảng cáo</strong><AccountCombobox accounts={p.adAccounts} value="" onChange={p.onChangeAdAccountMetaId}/><div className="flex flex-wrap gap-1">{p.multiAccountIds.map(id=><button key={id} className="rounded bg-blue-50 px-2 py-1 text-xs" onClick={()=>p.onToggleMultiAccount(id)}>{p.adAccounts.find(x=>x.metaId.replace(/^act_/,'')===id.replace(/^act_/,''))?.name||id} ×</button>)}</div></div>
   <label>Fanpage<select value={p.pageMetaId} onChange={e=>p.onChangePageMetaId(e.target.value)}><option value="">Chọn Trang</option>{!page&&p.pageMetaId&&<option value={p.pageMetaId}>{p.pageMetaId} · cần xác minh</option>}{p.fanpages.map(x=><option key={x.metaId} value={x.metaId}>{x.name}</option>)}</select></label>
   <label>Ngân sách<select value={s.budgetLevel} onChange={e=>change({budgetLevel:e.target.value,budgetType:s.budgetType||'daily'})}><option value="">Chọn cấp</option><option value="adset">Theo nhóm (ABO)</option><option value="campaign">Theo chiến dịch (CBO)</option></select></label>
   <label>{lifetime?'Trọn đời':'Hằng ngày'} · VNĐ<input type="number" min="1" value={amount} placeholder="Nhập ngân sách" onChange={e=>campaign?change({budgetAmount:e.target.value}):lifetime?change({groupTotal:e.target.value}):p.onChangeDailyBudget(Number(e.target.value))}/></label>
   <label>Đối tượng<select value={p.selectedTargetCodes[0]||''} onChange={e=>q.targets(e.target.value?[e.target.value]:[])}><option value="">Chọn mẫu đối tượng</option>{p.targetPresets.map(x=><option key={x.id} value={x.code}>{x.name}</option>)}</select></label>
   <label>Bắt đầu<input type="datetime-local" value={s.startTime} onChange={e=>change({startTime:e.target.value})}/></label>
   {(lifetime||s.endTime)&&<label>Kết thúc<input type="datetime-local" value={s.endTime} onChange={e=>change({endTime:e.target.value})}/></label>}
   {(s.startTime||lifetime||s.endTime)&&<label>Múi giờ<input value={s.timeZone} onChange={e=>change({timeZone:e.target.value})}/></label>}
   {s.destinationType==='website'&&<><label>Website<input type="url" placeholder="https://…" value={s.destinationUrl} onChange={e=>change({destinationUrl:e.target.value})}/></label><div>{p.pixelPanel}<details open={!p.pixelPanel} className="mt-1"><summary className="cursor-pointer">Nhập ID Pixel thủ công</summary><label>Pixel / Dataset<input inputMode="numeric" value={s.pixelOrDatasetId} onChange={e=>change({pixelOrDatasetId:e.target.value.trim()})}/></label></details></div>
   <label>Sự kiện chuyển đổi<select value={s.conversionEvent} onChange={e=>change({conversionEvent:e.target.value})}><option value="">Chọn sự kiện</option><option value="Purchase">Mua hàng</option><option value="AddToCart">Thêm vào giỏ</option><option value="InitiateCheckout">Bắt đầu thanh toán</option><option value="ViewContent">Xem nội dung</option><option value="Lead">Khách hàng tiềm năng</option><option value="CompleteRegistration">Hoàn tất đăng ký</option></select></label>
   <label>Tham số UTM (tùy chọn)<input placeholder="utm_source=facebook&utm_medium=paid" value={s.trackingUrl} onChange={e=>change({trackingUrl:e.target.value})}/></label>
   <span>Tối ưu lượt chuyển đổi · {post?'Bài cũ giữ nguyên URL gốc':'Kiểm tra URL và nút Mua ngay ở bước nội dung'}</span></>}
  </div>
  {p.audiencePanel}
  {p.productCode && q.templates.some(x=>x.configJson?.productCode===p.productCode)&&<details><summary>Mẫu mặc định cho sản phẩm trên thiết bị này</summary>
   <select aria-label="Mẫu mặc định" value={preferred} onChange={e=>{try{localStorage.setItem('launcher:default:'+p.productCode,e.target.value);setPreferred(e.target.value);}catch{window.alert('Trình duyệt không cho phép lưu tùy chọn.');}}}><option value="">Hỏi khi chọn mẫu</option>{q.templates.filter(x=>x.configJson?.productCode===p.productCode).map(x=><option key={x.id} value={x.code}>{x.name}</option>)}</select></details>}
  <details><summary>Đồng bộ tài khoản và Trang</summary>{p.sourcesPanel}</details>
  <details><summary>Lưu cấu hình thành mẫu dùng chung</summary><p className="my-2 text-xs">Lưu theo sản phẩm, gồm ngân sách, đối tượng và thiết lập chuyển đổi. Bỏ qua tài khoản, Fanpage, lịch và nội dung.</p>
   <div className="flex gap-2"><input aria-label="Tên mẫu chiến dịch" placeholder="Tên mẫu" value={templateName} onChange={e=>setTemplateName(e.target.value)}/><button className="shrink-0 text-blue-700" disabled={!templateName.trim()||!p.productCode||saving} onClick={async()=>{setSaving(true);try{if(await q.save(templateName.trim()))setTemplateName('');}finally{setSaving(false);}}}>Lưu mẫu</button></div></details>
 </section>;
}
