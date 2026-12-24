'use client';
import {launcherFields,type LauncherSettings} from '@/lib/launcher-settings';
const groups=[['Chiến dịch và ngân sách',0,7],['Lịch chạy',7,11],['Đối tượng',11,20],['Vị trí và tối ưu hóa',20,30],['Nội dung quảng cáo',30,launcherFields.length]] as const;
export function AdvancedAdSettings({settings,onChange}:{settings:LauncherSettings;onChange:(next:LauncherSettings)=>void}) {
 return <section className="space-y-4 rounded-xl border bg-white p-5">
  <div><h2 className="text-lg font-bold">Thiết lập quảng cáo chi tiết</h2><p className="mt-1 text-sm text-amber-800">Các mục dưới đây chỉ để ghi cấu hình trong nháp; chưa được kiểm tra, ánh xạ hay gửi Meta. Để trống nghĩa là chưa thiết lập, không phải Meta đã chọn mặc định. Khi có mẫu target phía trên, cần đối chiếu thủ công: các mục này không ghi đè mẫu.</p></div>
  {groups.map(([title,start,end])=><details key={title} open className="rounded-lg border p-4"><summary className="cursor-pointer font-semibold">{title}</summary><div className="mt-4 grid gap-4 md:grid-cols-2">{launcherFields.slice(start,end).map(field=>{
   const value=settings[field.key];const update=(v:string)=>onChange({...settings,[field.key]:v});
   const options='options' in field?field.options:undefined;const hint='hint' in field?field.hint:undefined;
   const id=`ad-setting-${field.key}`;
   return <div key={field.key}><label htmlFor={id} className="block text-sm font-medium">{field.label}</label>{field.kind==='select'?<select id={id} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm">{options?.map(([v,l])=><option key={v} value={v}>{l}</option>)}{value&&!options?.some(([v])=>v===value)&&<option value={value}>{value} (cần kiểm tra)</option>}</select>:field.kind==='textarea'?<textarea id={id} rows={3} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/>:<input id={id} type={field.kind} maxLength={4000} value={value} onChange={e=>update(e.target.value)} className="mt-1 w-full rounded-lg border p-2 text-sm"/>}{hint&&<p className="mt-1 text-xs text-slate-500">{hint}</p>}</div>;
  })}</div></details>)}
  {(settings.ageMin && settings.ageMax && Number(settings.ageMin)>Number(settings.ageMax))&&<p role="alert" className="text-sm text-red-700">Độ tuổi tối thiểu lớn hơn tối đa; hãy kiểm tra lại.</p>}
  {(settings.startTime && settings.endTime && settings.startTime>settings.endTime)&&<p role="alert" className="text-sm text-red-700">Thời gian bắt đầu sau thời gian kết thúc; hãy kiểm tra lại múi giờ và lịch.</p>}
  <details className="rounded-lg border border-indigo-200 bg-indigo-50 p-4"><summary className="cursor-pointer font-semibold">Rà soát thiết lập chi tiết đã nhập</summary><p className="mt-2 text-sm">Đây là bản tóm tắt nháp, không xác nhận hợp lệ hoặc sẵn sàng đăng.</p><dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">{launcherFields.map(field=><div key={field.key}><dt className="font-semibold">{field.label}</dt><dd className="whitespace-pre-wrap break-words">{settings[field.key]||'Chưa thiết lập'}</dd></div>)}</dl></details>
 </section>;
}
