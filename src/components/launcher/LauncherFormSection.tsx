"use client";

import React from "react";
import { AccountCombobox } from "./AccountCombobox";
import { filterLauncherAccounts } from "@/lib/launcher-account-search";
import { AdvancedSettingRows } from "./AdvancedAdSettings";
import type { LauncherSettings } from "@/lib/launcher-settings";
import { Layers, Film, Sparkles } from "lucide-react";
import type {
  AdPresetDTO,
  CreativeDTO,
  LauncherFlowType,
  MetaPostDTO,
} from "@/types/domain";

import type {LauncherAccount,LauncherPage} from './LiveMetaSources';

export interface LauncherBuilderFormProps {
  advancedSettings?: LauncherSettings;
  onChangeAdvancedSettings?: (settings: LauncherSettings) => void;
  copiesPanel?: React.ReactNode;
  metaPostsPanel?: React.ReactNode;
  flowType: LauncherFlowType;
  onChangeFlowType: (flow: LauncherFlowType) => void;
  productsList: Array<{ id: number; code: string; name: string }>;
  productCode: string;
  onChangeProductCode: (code: string) => void;
  objective: "MESSAGES" | "CONVERSIONS" | "TRAFFIC";
  onChangeObjective: (obj: "MESSAGES" | "CONVERSIONS" | "TRAFFIC") => void;
  dailyBudget: number;
  onChangeDailyBudget: (val: number) => void;
  adAccounts: LauncherAccount[];
  adAccountMetaId: string;
  onChangeAdAccountMetaId: (val: string) => void;
  multiAccountIds: string[];
  onToggleMultiAccount: (metaId: string) => void;
  fanpages: LauncherPage[];
  pageMetaId: string;
  onChangePageMetaId: (val: string) => void;
  ctaType: string;
  onChangeCtaType: (val: string) => void;
  postsList: MetaPostDTO[];
  effectiveObjectStoryId: string;
  onChangeEffectiveObjectStoryId: (val: string) => void;
  creativesList: CreativeDTO[];
  creativeId: string;
  onChangeCreativeId: (val: string) => void;
  copyVersion: string;
  onChangeCopyVersion: (val: string) => void;
  headline: string;
  onChangeHeadline: (val: string) => void;
  primaryText: string;
  onChangePrimaryText: (val: string) => void;
  targetPresets: AdPresetDTO[];
  selectedTargetCodes: string[];
  onToggleTargetPreset: (code: string) => void;
  messagePresets: AdPresetDTO[];
  messagePresetCode: string;
  onChangeMessagePresetCode: (code: string) => void;
  sourcesPanel: React.ReactNode;
  campaignMode: string;
  campaignId: string;
  onChangeCampaignMode: (value: string) => void;
  onChangeCampaignId: (value: string) => void;
  campaignLookupPanel: React.ReactNode;
}


const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';
const palettes = {
 blue:{bar:'bg-blue-50 text-blue-950 border-blue-200',badge:'bg-blue-700',border:'border-blue-200'},
 orange:{bar:'bg-amber-50 text-amber-950 border-amber-200',badge:'bg-amber-600',border:'border-amber-200'},
 green:{bar:'bg-emerald-50 text-emerald-950 border-emerald-200',badge:'bg-emerald-700',border:'border-emerald-200'},
} as const;
function TableSection({number,title,subtitle,tone,children}:{number:string;title:string;subtitle:string;tone:keyof typeof palettes;children:React.ReactNode}){
 const c=palettes[tone];
 return <section aria-label={title} className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${c.border}`}>
  <div className={`flex items-center gap-3 border-b px-4 py-3 sm:px-5 ${c.bar}`}><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${c.badge}`}>{number}</span><div><h2 className="text-base font-bold">{title}</h2><p className="text-xs opacity-75">{subtitle}</p></div></div>
  <table className="w-full border-collapse text-left"><caption className="sr-only">{title}</caption><tbody className="divide-y divide-slate-100">{children}</tbody></table>
 </section>;
}
function Row({label,htmlFor,children,hint}:{label:string;htmlFor?:string;children:React.ReactNode;hint?:string}){
 return <tr className="block sm:table-row"><th scope="row" className="block px-4 pb-1 pt-4 text-left align-top text-sm font-semibold text-slate-700 sm:table-cell sm:w-52 sm:px-5 sm:py-4">{htmlFor?<label htmlFor={htmlFor}>{label}</label>:label}</th><td className="block px-4 pb-4 sm:table-cell sm:px-5 sm:py-3">{children}{hint&&<p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p>}</td></tr>;
}
export function LauncherFormSection(props: LauncherBuilderFormProps) {
 const {flowType,onChangeFlowType,productsList,productCode,onChangeProductCode,objective,onChangeObjective,dailyBudget,onChangeDailyBudget,adAccounts,adAccountMetaId,onChangeAdAccountMetaId,multiAccountIds,onToggleMultiAccount,fanpages,pageMetaId,onChangePageMetaId,ctaType,onChangeCtaType,postsList,effectiveObjectStoryId,onChangeEffectiveObjectStoryId,creativesList,creativeId,onChangeCreativeId,copyVersion,onChangeCopyVersion,headline,onChangeHeadline,primaryText,onChangePrimaryText,targetPresets,selectedTargetCodes,onToggleTargetPreset,messagePresets,messagePresetCode,onChangeMessagePresetCode,sourcesPanel,campaignMode,campaignId,onChangeCampaignMode,onChangeCampaignId,campaignLookupPanel}=props;
 const {advancedSettings,onChangeAdvancedSettings,copiesPanel,metaPostsPanel}=props;
 const [accountSearch,setAccountSearch]=React.useState('');
 const query=accountSearch.trim().toLocaleLowerCase('vi-VN');
 const filteredAccounts=filterLauncherAccounts(adAccounts,accountSearch);

 const advancedRows=(section:"campaign"|"group"|"ad",part:"all"|"budgetLevel"|"other"="all")=>advancedSettings && onChangeAdvancedSettings ? <AdvancedSettingRows settings={advancedSettings} onChange={onChangeAdvancedSettings} flowType={flowType} objective={objective} section={section} part={part}/> : null;
 const optionalRow=(section:"campaign"|"group"|"ad",part:"all"|"other"="all")=>advancedSettings && onChangeAdvancedSettings ? <Row label="Thiết lập tùy chọn"><details className="rounded-lg border border-slate-200 bg-slate-50"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-slate-700">Mở / ẩn thiết lập bổ sung</summary><p className="px-3 text-xs text-slate-600">Các mục này chỉ lưu trong nháp; đóng lại không xóa thông tin đã nhập.</p><table className="w-full border-collapse text-left"><tbody className="divide-y divide-slate-200">{advancedRows(section,part)}</tbody></table></details></Row> : null;
 const postFlow=flowType === "flow2_post_id";
 const isReadyVideo=(c:CreativeDTO)=>c.mediaType.toLowerCase() === 'video' && (flowType !== 'flow3_video_id' || c.mediaCache.some(m=>m.adAccountMetaId.replace(/^act_/, '')===adAccountMetaId.replace(/^act_/, '') && !!m.metaVideoId?.trim() && m.encodingStatus === 'ready'));
 const videos=creativesList.filter(isReadyVideo);
 return <div className="space-y-5">
  <section id="ad-source" aria-label="Chọn nguồn nội dung" className="overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
   <div className="flex items-center gap-3 border-b border-violet-200 bg-violet-50 px-4 py-3 text-violet-950 sm:px-5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-700 text-sm font-bold text-white">1</span><div><h2 className="font-bold">Chọn nguồn nội dung</h2><p className="text-xs text-violet-800">Khi đổi nguồn, thông tin chung vẫn được giữ.</p></div></div>
   <div className="grid gap-2 p-3 sm:grid-cols-3 sm:p-4">{[
    {id:'flow1_drive' as const,title:'Video từ Drive',description:'Video mới và nội dung mới',icon:Film},
    {id:'flow2_post_id' as const,title:'Bài viết có sẵn',description:'Dùng Post ID',icon:Layers},
    {id:'flow3_video_id' as const,title:'Video Meta có sẵn',description:'Video cũ, nội dung mới',icon:Sparkles},
   ].map(item=>{const Icon=item.icon,active=flowType===item.id;return <button key={item.id} type="button" aria-pressed={active} onClick={()=>onChangeFlowType(item.id)} className={`rounded-xl border-2 px-4 py-3 text-left transition-colors ${active?'border-violet-600 bg-violet-50 text-violet-950':'border-slate-200 bg-white text-slate-700 hover:border-violet-300'}`}><span className="flex items-center gap-2 text-sm font-bold"><Icon className="h-4 w-4"/>{item.title}</span><span className="mt-1 block text-xs opacity-80">{item.description}{active?' · Đang chọn':''}</span></button>;})}</div>
  </section>
  <TableSection number="2" title="Chiến dịch" subtitle="Tài khoản, mục tiêu và chiến dịch" tone="blue">
   <Row label="Tải danh sách">{sourcesPanel}</Row>
   <Row label={postFlow?'Tài khoản quảng cáo':'Tài khoản quảng cáo đích'} htmlFor={postFlow?undefined:'draft-account'} hint={postFlow?'Có thể chọn nhiều tài khoản để chuẩn bị bản nháp.':'Chọn tài khoản sử dụng cho bản nháp.'}>
    {postFlow?<div className="space-y-2"><label htmlFor="draft-account-search" className="sr-only">Tìm tài khoản quảng cáo theo tên hoặc ID</label><input id="draft-account-search" type="search" value={accountSearch} onChange={e=>setAccountSearch(e.target.value)} placeholder="Tìm tài khoản theo tên hoặc ID" className={inputClass}/><fieldset><legend className="sr-only">Chọn tài khoản quảng cáo</legend><div className="grid gap-2 sm:grid-cols-2">{filteredAccounts.map(a=><label key={a.metaId} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={multiAccountIds.includes(a.metaId)} onChange={()=>onToggleMultiAccount(a.metaId)}/><span>{a.name} <span className="text-xs text-slate-500">· {a.metaId}</span></span></label>)}</div>{query&&<p className="mt-2 text-xs text-slate-500">Đang chọn {multiAccountIds.length} tài khoản; tài khoản đã chọn vẫn được giữ khi lọc.</p>}</fieldset>{adAccounts.length===0?<p className="text-sm text-slate-500">Chưa có tài khoản. Hãy tải danh sách phía trên.</p>:query&&!filteredAccounts.length?<p className="text-sm text-slate-500">Không tìm thấy tài khoản phù hợp.</p>:null}</div>:<AccountCombobox accounts={adAccounts} value={adAccountMetaId} onChange={onChangeAdAccountMetaId}/>}
   </Row>
   <Row label="Sản phẩm" htmlFor="draft-product"><select id="draft-product" value={productCode} onChange={e=>onChangeProductCode(e.target.value)} className={inputClass}><option value="">Chọn sản phẩm</option>{productsList.map(p=><option key={p.id} value={p.code}>{p.code} — {p.name}</option>)}</select></Row>
   <Row label="Mục tiêu" htmlFor="draft-objective"><select id="draft-objective" value={objective} onChange={e=>onChangeObjective(e.target.value as typeof objective)} className={inputClass}><option value="MESSAGES">Tin nhắn</option><option value="CONVERSIONS">Chuyển đổi</option><option value="TRAFFIC">Lưu lượng</option></select></Row>
   <Row label="Chiến dịch" htmlFor="draft-campaign-mode"><select id="draft-campaign-mode" value={campaignMode} onChange={e=>onChangeCampaignMode(e.target.value)} className={inputClass}><option value="">Chưa chọn</option><option value="new">Tạo chiến dịch mới</option><option value="existing">Dùng chiến dịch có sẵn</option>{campaignMode&&!['new','existing'].includes(campaignMode)&&<option value={campaignMode}>{campaignMode} (cần kiểm tra)</option>}</select></Row>
   {campaignMode==='existing'&&<Row label="Chiến dịch có sẵn" htmlFor="draft-campaign-id" hint="Chọn từ Meta hoặc nhập ID; cần kiểm tra lại tài khoản và mục tiêu."><input id="draft-campaign-id" value={campaignId} onChange={e=>onChangeCampaignId(e.target.value)} placeholder="Nhập ID chiến dịch" className={inputClass}/><div className="mt-3">{campaignLookupPanel}</div></Row>}
   {advancedRows("campaign","budgetLevel")}
   {optionalRow("campaign","other")}
  </TableSection>
  <TableSection number="3" title="Nhóm quảng cáo" subtitle="Ngân sách và đối tượng" tone="orange">
   <Row label="Ngân sách ngày / nhóm" htmlFor="draft-budget" hint={advancedSettings?.budgetLevel==='campaign'?'Bạn đang dự kiến ngân sách ở chiến dịch. Trường ngân sách nhóm này vẫn được giữ để kiểm tra nháp; chưa áp dụng lên Meta.':'Nếu chọn ngân sách ở nhóm, nhập ngân sách ngày tại đây. Đơn vị hiển thị: VNĐ; cần đối chiếu tiền tệ tài khoản Meta. Chỉ là thông tin nháp.'}><div className="relative max-w-sm"><input id="draft-budget" type="number" min="0" step="50000" value={dailyBudget} onChange={e=>onChangeDailyBudget(Number(e.target.value))} className={`${inputClass} pr-16`}/><span className="absolute right-3 top-3 text-xs font-semibold text-slate-500">VNĐ / ngày</span></div></Row>
   <Row label="Mẫu đối tượng" hint={postFlow?'Có thể chọn nhiều mẫu cho bản nháp.':'Chọn một mẫu; bạn có thể ghi thêm thiết lập bên dưới.'}><div className="flex flex-wrap gap-2">{targetPresets.map(tp=>{const active=selectedTargetCodes.includes(tp.code);return <button type="button" key={tp.id} aria-pressed={active} onClick={()=>onToggleTargetPreset(tp.code)} className={`rounded-lg border px-3 py-2 text-left text-sm ${active?'border-amber-500 bg-amber-50 text-amber-950':'border-slate-200 text-slate-700 hover:bg-slate-50'}`}><span className="font-semibold">{tp.code}</span><span className="ml-2 text-xs">{tp.name}</span></button>;})}{!targetPresets.length&&<span className="text-sm text-slate-500">Chưa có mẫu đối tượng đã lưu.</span>}</div></Row>
   {optionalRow("group")}
  </TableSection>
  <TableSection number="4" title="Quảng cáo" subtitle={postFlow?'Sử dụng bài viết có sẵn':flowType==='flow3_video_id'?'Video đã có và nội dung mới':'Video Drive và nội dung mới'} tone="green">
   <Row label="Fanpage" htmlFor="draft-page"><select id="draft-page" value={pageMetaId} onChange={e=>onChangePageMetaId(e.target.value)} className={inputClass}><option value="">Chọn Trang</option>{fanpages.map(p=><option key={p.metaId} value={p.metaId}>{p.name} · {p.metaId}</option>)}</select></Row>
   {postFlow?<Row label="Bài viết có sẵn" htmlFor="draft-post" hint="Nội dung sử dụng từ bài viết; thay đổi ở đây không sửa bài trên Trang."><div className="space-y-2"><select aria-label="Chọn bài viết đã lưu" value={postsList.some(p=>p.effectiveObjectStoryId===effectiveObjectStoryId)?effectiveObjectStoryId:''} onChange={e=>{const val=e.target.value;onChangeEffectiveObjectStoryId(val);const found=postsList.find(p=>p.effectiveObjectStoryId===val);if(found){onChangePageMetaId(found.pageMetaId);onChangeCtaType(found.ctaType);}}} className={inputClass}><option value="">Chọn bài viết đã lưu</option>{postsList.map(p=><option key={p.id} value={p.effectiveObjectStoryId}>{p.effectiveObjectStoryId} — {p.headline}</option>)}</select><input id="draft-post" value={effectiveObjectStoryId} onChange={e=>onChangeEffectiveObjectStoryId(e.target.value)} placeholder="Hoặc nhập Post ID: page_id_post_id" className={inputClass}/>{metaPostsPanel}</div></Row>:<>
    <Row label={flowType==='flow3_video_id'?'Video Meta có sẵn':'Video từ Drive'} htmlFor="draft-video" hint={flowType==='flow3_video_id'?'Chỉ hiện video đã lưu ID Meta sẵn sàng cho tài khoản đang chọn; chưa xác minh lại trên Meta.':'Chọn video đã có trong kho nội dung.'}><select id="draft-video" value={creativeId} onChange={e=>onChangeCreativeId(e.target.value)} className={inputClass}><option value="">Chọn video</option>{creativeId&&!videos.some(c=>String(c.id)===creativeId)&&<option value={creativeId}>Lựa chọn cũ không phù hợp — hãy chọn lại</option>}{videos.map(c=><option key={c.id} value={c.id}>{c.creativeCode} — {c.fileName}{c.fileSizeMb?` · ${c.fileSizeMb} MB`:''}</option>)}</select>{!videos.length&&<p className="mt-2 text-sm text-slate-500">{flowType==='flow3_video_id'?'Chưa có video sẵn sàng cho tài khoản này.':'Chưa có video trong kho.'}</p>}</Row>
    <Row label="Nội dung chính" htmlFor="draft-text"><textarea id="draft-text" rows={3} value={primaryText} onChange={e=>onChangePrimaryText(e.target.value)} placeholder="Nhập nội dung quảng cáo" className={inputClass}/></Row>
    <Row label="Tiêu đề" htmlFor="draft-headline"><input id="draft-headline" value={headline} onChange={e=>onChangeHeadline(e.target.value)} placeholder="Nhập tiêu đề" className={inputClass}/></Row>
    <Row label="Nhãn nội dung" htmlFor="draft-version" hint="Dùng để phân biệt các phiên bản trong bản nháp."><input id="draft-version" value={copyVersion} onChange={e=>onChangeCopyVersion(e.target.value)} className={inputClass}/></Row>
   </>}
   <Row label={postFlow?'CTA tham khảo':'Nút kêu gọi hành động'} htmlFor="draft-cta" hint={postFlow?'Chỉ dùng để kiểm tra nháp; không thay đổi CTA của bài viết hiện có.':undefined}><select id="draft-cta" value={ctaType} onChange={e=>onChangeCtaType(e.target.value)} className={inputClass}><option value="">Chọn CTA</option><option value="SEND_MESSAGE">Gửi tin nhắn</option><option value="SHOP_NOW">Mua ngay</option><option value="LEARN_MORE">Tìm hiểu thêm</option></select></Row>
   {objective === "MESSAGES" && flowType !== "flow2_post_id" && <Row label="Mẫu tin nhắn" htmlFor="draft-message"><select id="draft-message" value={messagePresetCode} onChange={e=>onChangeMessagePresetCode(e.target.value)} className={inputClass}><option value="">Không chọn mẫu tin nhắn</option>{messagePresets.map(mp=><option key={mp.id} value={mp.code}>{mp.code} — {mp.name}</option>)}</select></Row>}
   {optionalRow("ad")}
   {copiesPanel && <Row label="Nhân bản nháp">{copiesPanel}</Row>}
  </TableSection>
 </div>;
}
