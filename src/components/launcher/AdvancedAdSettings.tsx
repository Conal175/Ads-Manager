'use client';
import {launcherFields,type LauncherSettings} from '@/lib/launcher-settings';
import {checkLauncherDraft} from '@/lib/launcher-readiness';
const groups=[['Chiến dịch và ngân sách',0,7],['Lịch chạy',7,11],['Đối tượng',11,20],['Vị trí và tối ưu hóa',20,30],['Nội dung quảng cáo',30,launcherFields.length]] as const;
export function AdvancedAdSettings({settings,onChange}:{settings:LauncherSettings;onChange:(next:LauncherSettings)=>void}) {
 const issues=checkLauncherDraft(settings);
 return <section className="space-y-4 rounded-xl border bg-white p-5">
  <div><h2 className="text-lg font-bold">Thiết lập quảng cáo chi tiết</h2><p className="mt-1 text-sm text-amber-800">Các mục dưới đây chỉ để ghi cấu hình trong nháp; kiểm tra bên dưới chỉ phát hiện một số mâu thuẫn, chưa ánh xạ hay gửi Meta. Để trống nghĩa là chưa thiết lập, không phải Meta đã chọn mặc định. Khi có mẫu target phía trên, cần đối chiếu thủ công: các mục này không ghi đè mẫu.</p></div>
  {groups.map(([title,start,end])=><details key={title} open className="rounded-lg border p-4"><summary className="cursor-pointer font-semibold">{title}</summary><div className="mt-4 grid gap-4 md:grid-cols-2">{launcherFields.slice(start,end).map(field=>{
   const value=settings[field.key];const update=(v:string)=>onChange({...settings,[field.key]:v});
   const options='options' in field?field.options:undefined;const hint='hint' in field?field.hint:undefined;
   const id=`ad-setting-${field.key}`;
   return <div key={field.key}><label htmlFor={id} className="block text-sm font-medium">{field.label}</label>{field.kind==='select'?<select id={id} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm">{options?.map(([v,l])=><option key={v} value={v}>{l}</option>)}{value&&!options?.some(([v])=>v===value)&&<option value={value}>{value} (cần kiểm tra)</option>}</select>:field.kind==='textarea'?<textarea id={id} rows={3} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/>:<input id={id} type={field.kind} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/>}{hint&&<p className="mt-1 text-xs text-slate-500">{hint}</p>}</div>;
  })}</div></details>)}
  <section aria-label="Kiểm tra thiết lập chi tiết" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm"><h3 className="font-semibold">Kiểm tra nháp chi tiết</h3><p className="mt-1">Chỉ kiểm tra một số mâu thuẫn và định dạng; không xác nhận quyền, tính hợp lệ hay khả năng chạy trên Meta.</p>{issues.length?<ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue,i)=><li key={`${issue.field}-${i}`}><a href={`#ad-setting-${issue.field}`} className="text-amber-900 underline">{issue.message}</a></li>)}</ul>:<p className="mt-2">Chưa phát hiện mâu thuẫn trong các mục đã kiểm tra. Nhiều thiết lập vẫn có thể còn thiếu.</p>}</section>
  <details className="rounded-lg border border-indigo-200 bg-indigo-50 p-4"><summary className="cursor-pointer font-semibold">Rà soát thiết lập chi tiết đã nhập</summary><p className="mt-2 text-sm">Đây là bản tóm tắt nháp, không xác nhận hợp lệ hoặc sẵn sàng đăng.</p><dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">{launcherFields.map(field=><div key={field.key}><dt className="font-semibold">{field.label}</dt><dd className="whitespace-pre-wrap break-words">{settings[field.key]||'Chưa thiết lập'}</dd></div>)}</dl></details>
 </section>;
}
