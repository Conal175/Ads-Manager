import {networks,selectedSlots,placementLabel} from '@/lib/launcher-placement';
import {metaObjectives,type LauncherObjective} from '@/lib/launcher-objectives';
import {buttons,ctas,destinations,matrix,setupProblem,slots} from '@/lib/launcher-options';
import type {LauncherSettings} from '@/lib/launcher-settings';

type Props={s:LauncherSettings;objective:LauncherObjective;update:(s:LauncherSettings,o:LauncherObjective,cta?:string)=>void};
export function GoalSettings({s,objective:o,update}:Props){
 const d=s.destinationType,choices=matrix[o]||{},goals=choices[d]||[];
 const change=(patch:Partial<LauncherSettings>)=>update({...s,...patch},o);
 function reset(objective:LauncherObjective,dest=Object.keys(matrix[objective])[0]){
  const website=dest==='website';
  update({...s,destinationType:dest,optimization:matrix[objective][dest][0],
   messagingChannel:dest==='messaging'?'messenger':'',frequencyDays:'',frequencyCount:'',
   formId:'',appId:'',storeUrl:'',deepLink:'',attribution:'',
   pixelOrDatasetId:website&&d===dest?s.pixelOrDatasetId:'',
   destinationUrl:website&&d===dest?s.destinationUrl:'',trackingUrl:website&&d===dest?s.trackingUrl:'',
   conversionEvent:website?(objective==='OUTCOME_LEADS'?'Lead':'CompleteRegistration'):''},objective,ctas(dest,objective)[0]);
 }
 const manual=s.placementMode==='manual',custom=manual&&s.placements!=='facebook';
 const issue=setupProblem(o,s);
 return <>
 <label>Mục tiêu chiến dịch<select id="draft-destination" value={o} onChange={e=>reset(e.target.value as LauncherObjective)}>
 {!matrix[o]&&<option value={o}>Chọn lại mục tiêu</option>}
 {metaObjectives.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <label>Vị trí chuyển đổi<select value={d} onChange={e=>reset(o,e.target.value)}>
 {!choices[d]&&<option value={d}>Chọn đích đến</option>}
 {Object.keys(choices).map(k=><option key={k} value={k}>{destinations[k]}</option>)}</select></label>
 <label>Mục tiêu hiệu quả<select id="draft-optimization" value={s.optimization} onChange={e=>change({optimization:e.target.value,frequencyDays:'',frequencyCount:'',attribution:''})}>
 {!goals.includes(s.optimization)&&<option value={s.optimization}>Chọn cách tối ưu</option>}
 {goals.map(x=><option key={x}>{x}</option>)}</select></label>
 <details className="sm:col-span-2"><summary>Vị trí quảng cáo · {placementLabel(s)}</summary>
 <select aria-label="Chế độ vị trí" value={manual?'manual':'automatic'} onChange={e=>change(e.target.value==='automatic'?{placementMode:'automatic',devices:'',placements:''}:{placementMode:'manual',devices:'mobile',placements:'facebook'})}><option value="manual">Thủ công</option><option value="automatic">Tự động / theo đối tượng</option></select>
 {manual&&<div className="space-y-2 py-3">
 {['mobile','desktop'].map(d=><label key={d}><input type="checkbox" style={{width:16}} checked={s.devices.split(',').includes(d)} onChange={e=>change({devices:['mobile','desktop'].filter(x=>x===d?e.target.checked:s.devices.includes(x)).join(',')})}/> {d==='mobile'?'Di động':'Máy tính'}</label>)}
 {Object.entries(networks).map(([net,[label,positions]])=>{
 const all=selectedSlots(s),active=all.includes(net),set=Object.keys(positions).map(k=>net+':'+k),subset=active?set:set.filter(k=>all.includes(k));
 const put=(v:string[])=>change({placements:[...all.filter(k=>k.split(':')[0]!==net),...v].join(',')});
 return <div className="rounded-lg border p-2" key={net}><label><input style={{width:16}} type="checkbox" checked={active||!!subset.length} onChange={e=>put(e.target.checked?[net]:[])}/> {label} · {active?'Tất cả':subset.length}</label>
 {!!subset.length&&<details><summary>Chọn vị trí cụ thể</summary>
 <button type="button" onClick={()=>put([net])}>Tất cả vị trí tương thích</button>
 {Object.entries(positions).map(([k,name])=><label key={k}><input type="checkbox" style={{width:16}} disabled={k==='right_hand_column'&&!s.devices.includes('desktop')} checked={subset.includes(net+':'+k)&&(k!=='right_hand_column'||s.devices.includes('desktop'))} onChange={e=>put(set.filter(x=>x===net+':'+k?e.target.checked:subset.includes(x)).filter(x=>x!=='facebook:right_hand_column'||s.devices.includes('desktop')))}/> {name}</label>)}</details>}</div>
 })}
 <small>WhatsApp chưa hỗ trợ. Meta xác nhận khả năng phân phối theo từng mục tiêu.</small></div>}</details>
 <details className="sm:col-span-2"><summary>Đặt tên theo Sheet · {s.structure||'11'}</summary>
 <label>Cấu trúc<select value={s.structure||'11'} onChange={e=>change({structure:e.target.value})}>{['11','111','112','113','114'].map(x=><option key={x} value={x}>{x} · {x==='11'?'Linh hoạt':x.slice(-1)+' bài / nhóm'}</option>)}</select></label>
 {([['targetLabel','Tệp','Broad'],['ageLabel','Độ tuổi','35-65'],['regionLabel','Khu vực','Tỉnh']] as const).map(([k,title,example])=><label key={k}>{title}<input value={s[k]} placeholder={'Ví dụ '+example} onChange={e=>change({[k]:e.target.value})}/></label>)}
 <small>Chỉ dùng để đặt tên, không thay đổi nhắm chọn.</small></details>
 {o==='OUTCOME_AWARENESS'&&s.optimization==='Tiếp cận'&&<details className="sm:col-span-2"><summary>Giới hạn tần suất {s.frequencyCount&&s.frequencyCount+' lần / '+s.frequencyDays+' ngày'}</summary>
 <div className="quick-grid"><label>Số lần<input type="number" min={1} max={99} value={s.frequencyCount} onChange={e=>change({frequencyCount:e.target.value})}/></label><label>Trong số ngày<input type="number" min={1} max={99} value={s.frequencyDays} onChange={e=>change({frequencyDays:e.target.value})}/></label></div></details>}
 {['instant_form','combined','chatForm'].includes(d)&&<label>ID mẫu phản hồi tức thì<input inputMode="numeric" value={s.formId} onChange={e=>change({formId:e.target.value.trim()})}/><small>Trang cần chấp nhận điều khoản quảng cáo khách hàng tiềm năng trên Meta.</small></label>}
 {d==='app'&&<><label>ID ứng dụng Meta<input value={s.appId} onChange={e=>change({appId:e.target.value.trim()})}/></label><label>URL Google Play / App Store<input type="url" value={s.storeUrl} onChange={e=>change({storeUrl:e.target.value.trim()})}/></label><label>Liên kết sâu (tùy chọn)<input value={s.deepLink} onChange={e=>change({deepLink:e.target.value.trim()})}/></label></>}
 {d==='website'&&s.optimization==='Lượt chuyển đổi'&&<label>Ghi nhận sau lượt nhấp<select value={s.attribution} onChange={e=>change({attribution:e.target.value})}><option value="">Mặc định Meta</option><option value="1">1 ngày</option><option value="7">7 ngày</option></select></label>}
 {manual&&<small className="sm:col-span-2">Chỉ Facebook trên di động · {custom?'Giới hạn theo các vị trí đã chọn':'Tất cả vị trí Facebook tương thích'}.</small>}
 {issue&&<small className="sm:col-span-2 text-amber-600" role="status">{issue}</small>}
 </>;
}
export function ActionButton({destination,objective,value,onChange}:{destination:string;objective:string;value:string;onChange:(v:string)=>void}){
 const options=ctas(destination,objective);
 return <label>Nút hành động<select value={value} onChange={e=>onChange(e.target.value)}>{!options.includes(value)&&<option value={value}>Chọn lại nút</option>}{options.map(x=><option key={x} value={x}>{buttons[x]}</option>)}</select></label>;
}
