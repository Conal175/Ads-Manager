'use client';
import {useEffect,useRef} from 'react';
import type {LauncherObjective} from '@/lib/launcher-objectives';
import {launcherFields,type LauncherSettings} from '@/lib/launcher-settings';
import type {LauncherFlowType} from '@/types/domain';
import {checkLauncherDraft} from '@/lib/launcher-readiness';
export const fieldGroups = {
 campaign: {
  identity:['campaignName','specialCategories'],
  budget:['budgetLevel','budgetType','budgetAmount'],
  more:['spendingLimit'],
 },
 group: {
  identity:['adsetName'],
  conversion:['destinationUrl','pixelOrDatasetId','conversionEvent'],
  budget:['groupPeriod','groupTotal'],
  schedule:['startTime','endTime','timeZone'],
  audience:['locations','ageMin','ageMax','genders','languages'],
  placement:['placementMode','placements'],
  more:['deliverySchedule','excludedLocations','interests','includedAudiences','excludedAudiences','devices','trackingUrl','bidStrategy','bidAmount','attribution'],
 },
 ad: {identity:['adName'],more:['instagramId','creativeFormat','description','creativeNotes']},
} as const;
function visibleSetting(key:string,settings:LauncherSettings,flowType:LauncherFlowType,objective:LauncherObjective) {
 if (key==='groupPeriod') return settings.budgetLevel==='adset';
 if (key==='groupTotal') return settings.budgetLevel==='adset' && settings.groupPeriod==='lifetime';
 if (key==='placements' && settings.placementMode==='automatic' && !settings.placements.trim()) return false;
 if (['pixelOrDatasetId','conversionEvent'].includes(key) && settings.destinationType && settings.destinationType!=='website') return false;
 return !['buyingType','destinationType','optimization','messagingChannel','otherDestination'].includes(key) && !(flowType==='flow2_post_id' && ['creativeFormat','description','creativeNotes'].includes(key)) && !(!['CONVERSIONS','OUTCOME_ENGAGEMENT','OUTCOME_LEADS','OUTCOME_SALES'].includes(objective) && ['pixelOrDatasetId','conversionEvent'].includes(key)) && !((objective==='MESSAGES' || settings.destinationType==='messaging') && ['destinationUrl','trackingUrl'].includes(key)) && !(settings.campaignMode==='existing' && key==='campaignName') && !(settings.campaignMode==='new' && key==='campaignId') && !(settings.budgetLevel!=='campaign' && ['budgetType','budgetAmount'].includes(key));
}
export function AdvancedSettingRows({settings,onChange,flowType,objective,keys,preview}:{settings:LauncherSettings;onChange:(next:LauncherSettings)=>void;flowType:LauncherFlowType;objective:LauncherObjective;keys:readonly string[];preview?:string}) {
 return <>{keys.map(key=>launcherFields.find(f=>f.key===key)!).filter(field=>visibleSetting(field.key,settings,flowType,objective)).map(field=>{
  const value=settings[field.key]; const id=`ad-setting-${field.key}`;
  const options='options' in field?field.options:undefined; const hint=field.key==='budgetLevel'?'Chọn Nhóm quảng cáo để nhập ngân sách ngày ở bảng Nhóm quảng cáo; chọn Chiến dịch để nhập ngân sách dự kiến tại đây. Số tiền chiến dịch đã nhập được giữ trong nháp khi đổi cấp; chưa gửi Meta.': 'hint' in field?field.hint:undefined;
  const update=(v:string)=>onChange({...settings,[field.key]:v});
  const cls='w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm';
  return <tr key={field.key} className="block sm:table-row"><th scope="row" className="block px-4 pb-1 pt-4 text-left align-top text-sm font-semibold text-slate-700 sm:table-cell sm:w-52 sm:px-5 sm:py-4"><label htmlFor={id}>{field.label}{field.key==='endTime' && (settings.budgetLevel==='campaign' ? settings.budgetType==='lifetime' : settings.budgetLevel==='adset' && settings.groupPeriod==='lifetime') && ' *'}</label></th><td className="block px-4 pb-4 sm:table-cell sm:px-5 sm:py-3">{field.kind==='select'?<select id={id} value={value} onChange={e=>update(e.target.value)} className={cls}>{options?.map(([v,l])=><option key={v} value={v}>{l}</option>)}{value&&!options?.some(([v])=>v===value)&&<option value={value}>{value} (cần kiểm tra)</option>}</select>:field.kind==='textarea'?<textarea id={id} rows={3} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className={cls}/>:<input id={id} placeholder={field.key.endsWith('Name')?preview:undefined} required={field.key==='endTime' && (settings.budgetLevel==='campaign' ? settings.budgetType==='lifetime' : settings.budgetLevel==='adset' && settings.groupPeriod==='lifetime')} type={field.kind} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className={cls}/ >}{field.key.endsWith('Name') && !value && preview && <small className="block text-slate-500">Tự động · {preview}</small>}
  {['budgetAmount','groupTotal'].includes(field.key) && /^\d+$/.test(value) && <small className="block text-blue-700">{Number(value).toLocaleString('vi-VN')} VNĐ</small>}
  {hint&&<details className="mt-1 text-xs text-slate-500"><summary className="cursor-pointer">Hướng dẫn</summary>{hint}</details>}</td></tr>;
 })}</>;
}
export function getAdvancedDraftIssues(settings:LauncherSettings,flowType:LauncherFlowType,objective:LauncherObjective) {
 const visible=(key:string)=>visibleSetting(key,settings,flowType,objective);
 return checkLauncherDraft(settings.budgetLevel==='campaign'?settings:{...settings,budgetLevel:'',budgetType:'',budgetAmount:''}).filter(issue=>visible(issue.field));
}
export function AdvancedAdSettings({settings,flowType,objective,onFixField}:{settings:LauncherSettings;onChange:(next:LauncherSettings)=>void;flowType:LauncherFlowType;objective:LauncherObjective;onFixField?:(field:string)=>void}) {
 const visible=(key:string)=>visibleSetting(key,settings,flowType,objective);
 const issues=getAdvancedDraftIssues(settings,flowType,objective);
 const details=useRef<HTMLDetailsElement>(null);
 const issueKey=issues.map(i=>i.field+':'+i.message).join('|');
 useEffect(()=>{if(issueKey && details.current)details.current.open=true;},[issueKey]);
 return <details ref={details} className="space-y-4 rounded-xl border bg-white p-5"><summary className="cursor-pointer text-base font-bold">Kiểm tra thiết lập nâng cao</summary>
  <div><p className="mt-1 text-sm text-amber-800">Các mục trong bảng chỉ để ghi cấu hình trong nháp; kiểm tra bên dưới chỉ phát hiện một số mâu thuẫn, chưa ánh xạ hay gửi Meta. Để trống nghĩa là chưa thiết lập, không phải Meta đã chọn mặc định. Khi có mẫu target phía trên, cần đối chiếu thủ công: các mục này không ghi đè mẫu. Các trường không phù hợp với nguồn hoặc mục tiêu hiện tại được ẩn nhưng vẫn giữ trong nháp để bạn kiểm tra khi chuyển lại.</p></div>
  <section aria-label="Kiểm tra thiết lập chi tiết" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm"><h3 className="font-semibold">Thiết lập cần rà soát</h3><p className="mt-1">Chỉ kiểm tra một số mâu thuẫn và định dạng; không xác nhận quyền, tính hợp lệ hay khả năng chạy trên Meta.</p>{issues.length?<ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue,i)=><li key={`${issue.field}-${i}`}><a href={`#ad-setting-${issue.field}`} onClick={event=>{if(onFixField){event.preventDefault();onFixField(issue.field);}else{const target=document.getElementById(`ad-setting-${issue.field}`);target?.closest('details')?.setAttribute('open','');}}} className="text-amber-900 underline">{issue.message}</a></li>)}</ul>:<p className="mt-2">Chưa phát hiện mâu thuẫn trong các mục đã kiểm tra. Nhiều thiết lập vẫn có thể còn thiếu.</p>}</section>
  <details className="rounded-lg border border-slate-200 bg-slate-50 p-4"><summary className="cursor-pointer font-semibold">Rà soát thiết lập chi tiết đã nhập</summary><p className="mt-2 text-sm">Đây là bản tóm tắt nháp, không xác nhận hợp lệ hoặc sẵn sàng đăng.</p><dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">{launcherFields.filter(field=>visible(field.key)).map(field=><div key={field.key}><dt className="font-semibold">{field.label}</dt><dd className="whitespace-pre-wrap break-words">{settings[field.key]||'Chưa thiết lập'}</dd></div>)}</dl></details>
 </details>;
}
