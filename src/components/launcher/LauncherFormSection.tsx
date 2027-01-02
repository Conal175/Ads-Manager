"use client";

import {QuickEditor,type QuickOptions} from "./QuickEditor";
import React, {useEffect,useRef,useState} from "react";
import {metaObjectives, objectiveDescriptions, draftDestinationOptions, draftDestinationLabel, type LauncherObjective} from "@/lib/launcher-objectives";
import { AccountCombobox } from "./AccountCombobox";
import { videoReadyForAccounts } from '@/lib/launcher-account-selection';
import { fieldGroups, AdvancedSettingRows, getAdvancedDraftIssues } from "./AdvancedAdSettings";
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
  activeStep?: number;
  quick?:QuickOptions;
  audiencePanel?:React.ReactNode;
  videoPanel?:React.ReactNode; pixelPanel?:React.ReactNode;
  messagePanel?:React.ReactNode;
  onFixField?:(field:string)=>void;
  names?: {campaign:string;group:string;ad:string};
  advancedSettings?: LauncherSettings;
  onChangeAdvancedSettings?: (settings: LauncherSettings) => void;
  copiesPanel?: React.ReactNode;
  metaPostsPanel?: React.ReactNode;
  flowType: LauncherFlowType;
  onChangeFlowType: (flow: LauncherFlowType) => void;
  productsList: Array<{ id: number; code: string; name: string }>;
  productCode: string;
  onChangeProductCode: (code: string) => void;
  objective: LauncherObjective;
  onChangeObjective: (obj: LauncherObjective) => void;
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


const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';

function CopyableId({value}:{value:string}) {
 const [notice,setNotice]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(value);setNotice('Đã sao chép');}catch{setNotice('Không thể sao chép tự động; hãy chọn và sao chép ID.');}}
 return <details className="text-xs text-slate-600"><summary className="cursor-pointer">ID tài khoản</summary><span className="break-all">{value}</span> <button type="button" onClick={()=>void copy()} className="rounded border bg-white px-2 py-1">Sao chép</button>{notice&&<span role="status" className="ml-2">{notice}</span>}</details>;
}
function AdvancedOptions({issueKey,children}:{issueKey:string;children:React.ReactNode}) {
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{if(issueKey && ref.current)ref.current.open=true;},[issueKey]);
 return <details ref={ref} className="rounded-lg border border-slate-200 bg-slate-50"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-slate-700">Cài đặt nâng cao</summary><p className="px-3 text-xs text-slate-600">Đóng lại vẫn giữ dữ liệu.</p><table className="w-full border-collapse text-left"><tbody className="divide-y divide-slate-200">{children}</tbody></table></details>;
}
function TableSection({number,title,subtitle,children,hidden=false}:{number:string;title:string;subtitle:string;children:React.ReactNode;hidden?:boolean}){
 const c={bar:'bg-white text-slate-900 border-slate-200',badge:'bg-blue-600',border:'border-slate-200'};
 return <section id={`launcher-section-${number}`} aria-label={title} tabIndex={-1} hidden={hidden} className={`${hidden ? "hidden" : ""} scroll-mt-5 overflow-hidden rounded-2xl border bg-white shadow-sm ${c.border}`}>
  <div className={`flex items-center gap-3 border-b px-4 py-3 sm:px-5 ${c.bar}`}><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${c.badge}`}>{number}</span><div><h2 className="text-base font-bold">{title}</h2><p className="text-xs opacity-75">{subtitle}</p></div></div>
  <table className="w-full border-collapse text-left"><caption className="sr-only">{title}</caption><tbody className="divide-y divide-slate-100">{children}</tbody></table>
 </section>;
}
function Row({label,htmlFor,children,hint}:{label:string;htmlFor?:string;children:React.ReactNode;hint?:string}){
 return <tr className="block sm:table-row"><th scope="row" className="block px-4 pb-1 pt-4 text-left align-top text-sm font-semibold text-slate-700 sm:table-cell sm:w-44 sm:px-5 sm:py-4">{htmlFor?<label htmlFor={htmlFor}>{label}</label>:label}</th><td className="block px-4 pb-4 sm:table-cell sm:px-5 sm:py-3">{children}{hint&&<details className="mt-1 text-xs text-slate-600"><summary className="inline-block cursor-pointer" aria-label={`Thông tin: ${label}`}>ⓘ Thông tin</summary><p className="mt-1 leading-relaxed">{hint}</p></details>}</td></tr>;
}
export function LauncherFormSection(props: LauncherBuilderFormProps) {
 const {flowType,onChangeFlowType,productsList,productCode,onChangeProductCode,objective,onChangeObjective,dailyBudget,onChangeDailyBudget,adAccounts,adAccountMetaId,onChangeAdAccountMetaId,multiAccountIds,onToggleMultiAccount,fanpages,pageMetaId,onChangePageMetaId,ctaType,onChangeCtaType,postsList,effectiveObjectStoryId,onChangeEffectiveObjectStoryId,creativesList,creativeId,onChangeCreativeId,copyVersion,onChangeCopyVersion,headline,onChangeHeadline,primaryText,onChangePrimaryText,targetPresets,selectedTargetCodes,onToggleTargetPreset,messagePresets,messagePresetCode,onChangeMessagePresetCode,sourcesPanel,campaignMode,campaignId,onChangeCampaignMode,onChangeCampaignId,campaignLookupPanel}=props;
 const {advancedSettings,onChangeAdvancedSettings,copiesPanel,metaPostsPanel}=props;

 const advancedRows=(keys:readonly string[],preview?:string)=>advancedSettings && onChangeAdvancedSettings ? <AdvancedSettingRows settings={advancedSettings} onChange={onChangeAdvancedSettings} flowType={flowType} objective={objective} keys={keys} preview={preview}/> : null;
 const groupTitle=(title:string)=>advancedSettings && onChangeAdvancedSettings ? <tr><th colSpan={2} className="bg-slate-50 px-5 py-3 text-left text-sm font-semibold text-slate-800">{title}</th></tr>:null;
 const optionalRow=(section:keyof typeof fieldGroups)=>{
  if(!advancedSettings || !onChangeAdvancedSettings)return null;
  const keys:readonly string[]=fieldGroups[section].more;
  const issueKey=getAdvancedDraftIssues(advancedSettings,flowType,objective).filter(issue=>keys.includes(issue.field)).map(issue=>issue.field+':'+issue.message).join('|');
  return <Row label="Tùy chọn"><AdvancedOptions issueKey={issueKey}>{advancedRows(keys)}</AdvancedOptions></Row>;
 };
 if(props.quick)return <QuickEditor p={props} q={props.quick}/>;
 const postFlow=flowType === "flow2_post_id";
 const isReadyVideo=(c:CreativeDTO)=>c.mediaType.toLowerCase() === 'video' && (flowType !== 'flow3_video_id' || videoReadyForAccounts(c.mediaCache,multiAccountIds));
 const videos=creativesList.filter(isReadyVideo);
 const selectedAccounts = multiAccountIds.filter(Boolean).map(id=>adAccounts.find(account=>account.metaId.replace(/^act_/, '')===id.replace(/^act_/, '')) || {metaId:id,name:`Tài khoản ${id}`,accountStatus:null});
 const currencies=[...new Set(selectedAccounts.map(a=>a.currency).filter((v):v is string=>!!v))];
 const currencyUnverified=selectedAccounts.some(a=>!a.currency);
 const currencyWarning=currencies.some(c=>c!=='VND') || currencies.length>1 || currencyUnverified;
 const destinationOptions=draftDestinationOptions(objective);
 const destination=advancedSettings?.destinationType || '';
 const pageAtGroup=destination==='messaging' || (!destination && objective==='MESSAGES');
 const pageRow= <Row label="Fanpage" htmlFor="draft-page"><select id="draft-page" value={pageMetaId} onChange={e=>onChangePageMetaId(e.target.value)} className={inputClass}><option value="">Chọn Trang</option>{fanpages.map(p=><option key={p.metaId} value={p.metaId}>{p.name} · {p.metaId}</option>)}</select></Row>;
 const destinationIsPrevious=!!destination && !destinationOptions.some(option=>option.value===destination);

 return <div className="space-y-5">
  <TableSection hidden={props.activeStep !== undefined && props.activeStep !== 0} number="1" title="Khởi tạo" subtitle="Nguồn nội dung, tài khoản và sản phẩm">
   <Row label="Nguồn nội dung" hint="Khi đổi nguồn, thông tin chung vẫn được giữ. Có thể chọn nhiều tài khoản ở bước Khởi tạo cho cả ba nguồn."><div id="ad-source" aria-label="Chọn nguồn nội dung">
   <div className="grid gap-2 sm:grid-cols-3">{[
    {id:'flow1_drive' as const,title:'Video từ Drive',description:'Video mới và nội dung mới',icon:Film},
    {id:'flow2_post_id' as const,title:'Bài viết có sẵn',description:'Dùng Post ID',icon:Layers},
    {id:'flow3_video_id' as const,title:'Video Meta có sẵn',description:'Video cũ, nội dung mới',icon:Sparkles},
   ].map(item=>{const Icon=item.icon,active=flowType===item.id;return <button key={item.id} type="button" aria-pressed={active} onClick={()=>onChangeFlowType(item.id)} className={`rounded-xl border-2 px-4 py-3 text-left transition-colors ${active?'border-blue-600 bg-blue-50 text-blue-950':'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}`}><span className="flex items-center gap-2 text-sm font-bold"><Icon className="h-4 w-4"/>{item.title}</span><span className="mt-1 block text-xs opacity-80">{item.description}{active?' · Đang chọn':''}</span></button>;})}</div>
   </div></Row>
   <Row label="Tải danh sách">{sourcesPanel}</Row>
   <Row label="Tài khoản quảng cáo" htmlFor="draft-account" hint="Tìm và thêm một hoặc nhiều tài khoản cho mọi nguồn nội dung. Các lựa chọn được giữ khi đổi nguồn.">
    <AccountCombobox accounts={adAccounts} value="" onChange={onChangeAdAccountMetaId}/>
    {selectedAccounts.length>0 && <div aria-label="Tài khoản đã chọn" className="mt-2 space-y-3">{[...new Set(selectedAccounts.map(account=>account.currency || 'Chưa rõ tiền tệ'))].map(currency=><section key={currency}><h3 className="text-xs font-bold text-slate-600">{currency} · {selectedAccounts.filter(account=>(account.currency || 'Chưa rõ tiền tệ')===currency).length} tài khoản</h3><ul className="mt-1 space-y-2">{selectedAccounts.filter(account=>(account.currency || 'Chưa rõ tiền tệ')===currency).map(account=><li key={account.metaId} className="flex flex-wrap items-center justify-between gap-2 rounded border bg-slate-50 p-2 text-sm"><div>{account.name} · {account.timeZone || 'chưa rõ múi giờ'}<CopyableId value={account.metaId}/></div><button type="button" onClick={()=>onToggleMultiAccount(account.metaId)} className="rounded border bg-white px-2 py-1 text-xs" aria-label={`Bỏ tài khoản ${account.name} ${account.metaId}`}>Bỏ chọn</button></li>)}</ul></section>)}</div>}
    {selectedAccounts.length>1 && <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">Mới chỉ lưu danh sách tài khoản trong một nháp. Chưa hỗ trợ ánh xạ riêng Page, Pixel, video, lịch và ngân sách cho từng tài khoản; quyền đều chưa xác minh. Không thể tạo hàng loạt.</p>}
   </Row>
   {selectedAccounts.length>0&&<Row label="Thông tin tài khoản" hint="Thông tin đã lưu có thể đã cũ; chưa xác nhận quyền hoặc trạng thái hiện tại trên Meta."><ul className="space-y-1 text-sm text-slate-700">{selectedAccounts.map(account=><li key={account.metaId}>{account.name} · {account.currency || 'Chưa rõ tiền tệ'} · {account.timeZone || 'Chưa rõ múi giờ'} · {account.accountStatus===1?'Hoạt động trong dữ liệu lưu':account.accountStatus==null?'Chưa rõ trạng thái':`Trạng thái đã lưu: ${account.accountStatus}`}</li>)}</ul>{currencyWarning&&<p role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Ngân sách ngày của nhóm hiện chỉ là số VNĐ trong nháp. Với tài khoản khác VNĐ hoặc chưa rõ tiền tệ, không dùng số này làm ngân sách Meta; web chưa hỗ trợ ngân sách riêng theo từng tiền tệ.</p>}</Row>}
   <Row label="Sản phẩm" htmlFor="draft-product"><select id="draft-product" value={productCode} onChange={e=>onChangeProductCode(e.target.value)} className={inputClass}><option value="">Chọn sản phẩm</option>{productsList.map(p=><option key={p.id} value={p.code}>{p.code} — {p.name}</option>)}</select></Row>
  </TableSection>
  <TableSection hidden={props.activeStep !== undefined && props.activeStep !== 1} number="2" title="Chiến dịch" subtitle="Mục tiêu và cấp ngân sách">
   <Row label="Cách mua" hint="Mới là lựa chọn dự kiến trong nháp; cần xác minh trên Meta."><select aria-label="Cách mua" value={advancedSettings?.buyingType || ''} onChange={e=>advancedSettings && onChangeAdvancedSettings?.({...advancedSettings,buyingType:e.target.value})} className={inputClass}><option value="">Chưa chọn</option><option value="AUCTION">Đấu giá</option></select></Row>
   <Row label="Bạn muốn đạt kết quả gì?">
    <fieldset><legend className="sr-only">Mục tiêu chiến dịch</legend><div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">{metaObjectives.map(([id,label])=><label key={id} className={`cursor-pointer rounded-xl border-2 p-3 text-sm ${objective===id?'border-blue-600 bg-blue-50 text-blue-950':'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}`}><span className="flex items-center gap-2 font-semibold"><input type="radio" name="campaign-objective" value={id} checked={objective===id} onChange={()=>onChangeObjective(id)}/>{label}</span><span className="mt-1 block text-xs font-normal text-slate-600">{objectiveDescriptions[id]}</span></label>)}</div></fieldset>
    {['MESSAGES','CONVERSIONS','TRAFFIC'].includes(objective)&&<p role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Mục tiêu nháp cũ: {objective} — hãy chọn lại mục tiêu phù hợp. Web không tự chuyển đổi. {objective==='CONVERSIONS'?'Hãy xác định đích và sự kiện trước khi phân biệt Khách hàng tiềm năng với Doanh số.':''}</p>}
    <p className="mt-2 text-xs text-slate-500">Khi đổi mục tiêu, nơi chuyển đổi và một số trường liên quan có thể bị ẩn nhưng vẫn được giữ trong nháp để kiểm tra lại. Nơi nhận kết quả được chọn ở nhóm. Nếu dùng chiến dịch có sẵn, cần kiểm tra mục tiêu thực tế của chiến dịch đó. Các lựa chọn chỉ dùng soạn nháp, chưa xác nhận Meta hỗ trợ.</p>
   </Row>
   <Row label="Chiến dịch" htmlFor="draft-campaign-mode"><select id="draft-campaign-mode" value={campaignMode} onChange={e=>onChangeCampaignMode(e.target.value)} className={inputClass}><option value="">Chưa chọn</option><option value="new">Tạo chiến dịch mới</option><option value="existing">Dùng chiến dịch có sẵn</option>{campaignMode&&!['new','existing'].includes(campaignMode)&&<option value={campaignMode}>{campaignMode} (cần kiểm tra)</option>}</select></Row>
   {campaignMode==='existing'&&<Row label="Chiến dịch có sẵn" htmlFor="draft-campaign-id" hint="Chọn từ Meta hoặc nhập ID; cần kiểm tra lại tài khoản và mục tiêu."><input id="draft-campaign-id" value={campaignId} onChange={e=>onChangeCampaignId(e.target.value)} placeholder="Nhập ID chiến dịch" className={inputClass}/><div className="mt-3">{campaignLookupPanel}</div></Row>}
   {advancedRows(fieldGroups.campaign.identity,props.names?.campaign)}
   {groupTitle("Ngân sách chiến dịch")}
   {advancedRows(fieldGroups.campaign.budget)}
   {optionalRow("campaign")}
  </TableSection>
  <TableSection hidden={props.activeStep !== undefined && props.activeStep !== 2} number="3" title="Nhóm quảng cáo" subtitle="Ngân sách và đối tượng">
   {advancedRows(fieldGroups.group.identity,props.names?.group)}
   {groupTitle("Chuyển đổi")}
   {advancedSettings && onChangeAdvancedSettings && <>
    <Row label="Khách hàng thực hiện ở đâu?" htmlFor="draft-destination" hint="Các lựa chọn là ví dụ để soạn nháp, không phải danh sách đầy đủ hay xác nhận Meta hỗ trợ.">
     <select id="draft-destination" aria-label="Nơi chuyển đổi" value={destination} onChange={e=>onChangeAdvancedSettings({...advancedSettings,destinationType:e.target.value})} className={inputClass}><option value="">Chưa chọn</option>{destinationOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}{destinationIsPrevious&&<option value={destination}>{draftDestinationLabel(destination)} — lựa chọn đã lưu, cần kiểm tra</option>}</select>
     {destinationIsPrevious&&<p role="status" className="mt-2 text-xs text-amber-800">Nơi chuyển đổi đã nhập được giữ lại khi đổi mục tiêu. Hãy kiểm tra lại tính phù hợp trước khi tiếp tục.</p>}
    </Row>
    {destination==='other'&&<Row label="Nơi chuyển đổi khác" htmlFor="draft-other-destination" hint="Ghi lại lựa chọn cần kiểm tra với Meta."><input id="draft-other-destination" value={advancedSettings.otherDestination} onChange={e=>onChangeAdvancedSettings({...advancedSettings,otherDestination:e.target.value})} className={inputClass}/></Row>}
    {destination==='messaging'&&<Row label="Ứng dụng nhận tin" htmlFor="draft-messaging-channel" hint="Chỉ ghi lựa chọn trong nháp; chưa kiểm tra liên kết hoặc tính tương thích trên Meta."><select id="draft-messaging-channel" value={advancedSettings.messagingChannel} onChange={e=>onChangeAdvancedSettings({...advancedSettings,messagingChannel:e.target.value})} className={inputClass}><option value="">Chưa chọn</option><option value="messenger">Messenger</option><option value="instagram">Instagram Direct</option><option value="whatsapp">WhatsApp</option>{advancedSettings.messagingChannel&&!['messenger','instagram','whatsapp'].includes(advancedSettings.messagingChannel)&&<option value={advancedSettings.messagingChannel}>{advancedSettings.messagingChannel} — cần kiểm tra</option>}</select></Row>}
    <Row label="Bạn muốn tối ưu điều gì?" htmlFor="draft-optimization" hint="Ghi kết quả mong muốn. Meta có thể cung cấp lựa chọn khác tùy cấu hình; thông tin này chưa được xác minh."><input id="draft-optimization" aria-label="Mục tiêu hiệu quả" value={advancedSettings.optimization} onChange={e=>onChangeAdvancedSettings({...advancedSettings,optimization:e.target.value})} className={inputClass} placeholder={destination==='messaging'?'Ví dụ: cuộc trò chuyện':destination==='website'?'Ví dụ: lượt xem trang đích':'Ví dụ: lượt tương tác'}/></Row>
   </>}
   {pageAtGroup && pageRow}
   {props.pixelPanel&&<Row label="Nguồn chuyển đổi">{props.pixelPanel}</Row>}
   {advancedRows(fieldGroups.group.conversion)}
   {groupTitle("Ngân sách và lịch chạy")}
   {advancedRows(fieldGroups.group.budget)}
   {advancedSettings?.budgetLevel!=='campaign' && !(advancedSettings?.budgetLevel==='adset' && advancedSettings.groupPeriod==='lifetime') && <Row label="Ngân sách ngày / nhóm" htmlFor="draft-budget" hint={advancedSettings?.budgetLevel==='campaign'?'Bạn đang dự kiến ngân sách ở chiến dịch. Trường ngân sách nhóm này vẫn được giữ để kiểm tra nháp; chưa áp dụng lên Meta.':'Nhập ngân sách ngày của nhóm. Đơn vị hiển thị: VNĐ; cần đối chiếu tiền tệ tài khoản Meta.'}><div className="relative max-w-sm"><input id="draft-budget" type="number" min="0" step="50000" value={dailyBudget} onChange={e=>onChangeDailyBudget(Number(e.target.value))} className={`${inputClass} pr-16`}/><span className="absolute right-3 top-3 text-xs font-semibold text-slate-500">VNĐ / ngày</span></div>{dailyBudget>0 && <small className="text-blue-700">{dailyBudget.toLocaleString("vi-VN")} VNĐ / ngày</small>}</Row>}
   {advancedRows(fieldGroups.group.schedule)}
   {groupTitle("Đối tượng")}
   {props.audiencePanel&&<Row label="Đối tượng đã lưu">{props.audiencePanel}</Row>}
   <Row label="Mẫu đối tượng" hint={postFlow?'Có thể chọn nhiều mẫu cho bản nháp.':'Chọn một mẫu; bạn có thể ghi thêm thiết lập bên dưới.'}><div id="draft-targets" tabIndex={-1} className="flex flex-wrap gap-2">{targetPresets.map(tp=>{const active=selectedTargetCodes.includes(tp.code);return <button type="button" key={tp.id} aria-pressed={active} onClick={()=>onToggleTargetPreset(tp.code)} className={`rounded-lg border px-3 py-2 text-left text-sm ${active?'border-amber-500 bg-amber-50 text-amber-950':'border-slate-200 text-slate-700 hover:bg-slate-50'}`}><span className="font-semibold">{tp.code}</span><span className="ml-2 text-xs">{tp.name}</span></button>;})}{!targetPresets.length&&<span className="text-sm text-slate-500">Chưa có mẫu đối tượng đã lưu.</span>}</div></Row>
   {advancedRows(fieldGroups.group.audience)}
   {groupTitle("Vị trí quảng cáo")}
   {advancedRows(fieldGroups.group.placement)}
   {optionalRow("group")}
  </TableSection>
  <TableSection hidden={props.activeStep !== undefined && props.activeStep !== 3} number="4" title="Quảng cáo" subtitle={postFlow?'Sử dụng bài viết có sẵn':flowType==='flow3_video_id'?'Video đã có và nội dung mới':'Video Drive và nội dung mới'}>
   {advancedRows(fieldGroups.ad.identity,props.names?.ad)}

   {!pageAtGroup && pageRow}
   {props.videoPanel&&<Row label="Video trên Meta">{props.videoPanel}</Row>}
   {postFlow?<Row label="Bài viết có sẵn" htmlFor="draft-post" hint="Nội dung sử dụng từ bài viết; thay đổi ở đây không sửa bài trên Trang."><div className="space-y-2"><select aria-label="Chọn bài viết đã lưu" value={postsList.some(p=>p.effectiveObjectStoryId===effectiveObjectStoryId)?effectiveObjectStoryId:''} onChange={e=>{const val=e.target.value;const found=postsList.find(p=>p.effectiveObjectStoryId===val);if(found){onChangePageMetaId(found.pageMetaId);onChangeCtaType(found.ctaType);}onChangeEffectiveObjectStoryId(val);}} className={inputClass}><option value="">Chọn bài viết đã lưu</option>{postsList.map(p=><option key={p.id} value={p.effectiveObjectStoryId}>{p.effectiveObjectStoryId} — {p.headline}</option>)}</select><input id="draft-post" value={effectiveObjectStoryId} onChange={e=>onChangeEffectiveObjectStoryId(e.target.value)} placeholder="Hoặc nhập Post ID: page_id_post_id" className={inputClass}/>{metaPostsPanel}</div></Row>:<>
    <Row label={flowType==='flow3_video_id'?'Video Meta có sẵn':'Video từ Drive'} htmlFor="draft-video" hint={flowType==='flow3_video_id'?'Chỉ hiện video có ID Meta sẵn sàng cho tất cả tài khoản đang chọn trong dữ liệu đã lưu; chưa xác minh lại trên Meta.':'Chọn video đã có trong kho nội dung.'}><select id="draft-video" value={creativeId} onChange={e=>onChangeCreativeId(e.target.value)} className={inputClass}><option value="">Chọn video</option>{creativeId&&!videos.some(c=>String(c.id)===creativeId)&&<option value={creativeId}>Lựa chọn cũ không phù hợp — hãy chọn lại</option>}{videos.map(c=><option key={c.id} value={c.id}>{c.creativeCode} — {c.fileName}{c.fileSizeMb?` · ${c.fileSizeMb} MB`:''}</option>)}</select>{!videos.length&&<p className="mt-2 text-sm text-slate-500">{flowType==='flow3_video_id'?'Chưa có video sẵn sàng cho tài khoản này.':'Chưa có video trong kho.'}</p>}</Row>
    <Row label="Nội dung chính" htmlFor="draft-text"><textarea id="draft-text" rows={3} value={primaryText} onChange={e=>onChangePrimaryText(e.target.value)} placeholder="Nhập nội dung quảng cáo" className={inputClass}/></Row>
    <Row label="Tiêu đề" htmlFor="draft-headline"><input id="draft-headline" value={headline} onChange={e=>onChangeHeadline(e.target.value)} placeholder="Nhập tiêu đề" className={inputClass}/></Row>
    <Row label="Nhãn nội dung" htmlFor="draft-version" hint="Dùng để phân biệt các phiên bản trong bản nháp."><input id="draft-version" value={copyVersion} onChange={e=>onChangeCopyVersion(e.target.value)} className={inputClass}/></Row>
   </>}
   <Row label={postFlow?'CTA tham khảo':'Nút kêu gọi hành động'} htmlFor="draft-cta" hint={postFlow?'Chỉ dùng để kiểm tra nháp; không thay đổi CTA của bài viết hiện có.':undefined}><select id="draft-cta" value={ctaType} onChange={e=>onChangeCtaType(e.target.value)} className={inputClass}><option value="">Chọn CTA</option><option value="SEND_MESSAGE">Gửi tin nhắn</option><option value="SHOP_NOW">Mua ngay</option><option value="LEARN_MORE">Tìm hiểu thêm</option></select></Row>
   {(objective === "MESSAGES" || advancedSettings?.destinationType === "messaging") && flowType !== "flow2_post_id" && <Row label="Mẫu đã lưu trên web" htmlFor="draft-message"><select id="draft-message" value={messagePresetCode} onChange={e=>onChangeMessagePresetCode(e.target.value)} className={inputClass}><option value="">Không chọn mẫu tin nhắn</option>{messagePresets.map(mp=><option key={mp.id} value={mp.code}>{mp.code} — {mp.name}</option>)}</select></Row>}
   {props.messagePanel&&<Row label="Mẫu từ Meta theo Fanpage">{props.messagePanel}</Row>}
   {optionalRow("ad")}
  </TableSection>
  <TableSection hidden={props.activeStep !== undefined && props.activeStep !== 4} number="5" title="Nhân bản nháp" subtitle="Rà soát từng tài khoản trước khi nhân bản">
   <Row label="Tài khoản đã chọn">
    {selectedAccounts.length ? <ul className="divide-y divide-slate-200">
     {selectedAccounts.map(a=><li key={a.metaId} className="flex flex-wrap justify-between gap-1 py-2 text-sm">
      <div className="break-all">{a.name}<CopyableId value={a.metaId}/></div>
      <span className={a.currency==='VND'?'text-teal-700':'text-amber-800'}>{a.currency || 'Chưa rõ tiền tệ'} · {a.timeZone || 'Chưa rõ múi giờ'}</span>
     </li>)}
    </ul> : <a className="text-sm text-blue-700 underline" href="#draft-account" onClick={event=>{if(props.onFixField){event.preventDefault();props.onFixField("adAccountMetaId");}}}>Chọn tài khoản ở bước 1</a>}
   </Row>
   {copiesPanel && <Row label="Nhân bản nháp">{copiesPanel}</Row>}
  </TableSection>
 </div>;
}
