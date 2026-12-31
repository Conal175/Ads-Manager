import type {LauncherSettings} from '@/lib/launcher-settings';
import {networks,selectedSlots,placementLabel,placementError,restriction,stale,repairSlots} from '@/lib/launcher-placement';

export function PlacementPicker({s,change}:{s:LauncherSettings;change:(patch:Partial<LauncherSettings>)=>void}){
 const mode=s.placementMode||'saved',all=selectedSlots(s),error=placementError(s);
 return <details className="sm:col-span-2 rounded-lg border p-3">
  <summary className="cursor-pointer font-semibold">Vị trí quảng cáo · {placementLabel(s)}</summary>
  <div className="grid gap-3 pt-3">
   <select aria-label="Chế độ vị trí" value={mode} onChange={e=>change(e.target.value==='manual'?{placementMode:'manual',devices:'mobile',placements:'facebook:feed'}:{placementMode:e.target.value,devices:'',placements:''})}>
    <option value="manual">Thủ công</option><option value="automatic">Tự động · mọi nền tảng và thiết bị</option><option value="saved">Theo đối tượng đã lưu</option>
   </select>
   {mode==='manual'?<>
    <div className="flex flex-wrap gap-4">{['mobile','desktop'].map(d=><label key={d}><input type="checkbox" style={{width:16}} checked={s.devices.split(',').includes(d)} onChange={e=>change({devices:['mobile','desktop'].filter(x=>x===d?e.target.checked:s.devices.includes(x)).join(',')})}/> {d==='mobile'?'Di động':'Máy tính'}</label>)}</div>
    <div className="flex flex-wrap gap-2">
     <button type="button" onClick={()=>change({devices:'mobile',placements:'facebook:feed,facebook:facebook_reels,facebook:story'})}>Facebook · Feed, Reels và Tin trên di động</button>
     {stale(s)&&<button type="button" onClick={()=>change(repairSlots(s))}>Bỏ vị trí ngừng hỗ trợ và cập nhật mã Threads</button>}
    </div>
    {Object.entries(networks).map(([net,[label,positions]])=>{
     const active=all.includes(net),selected=all.filter(x=>x.startsWith(net+':'));
     const put=(v:string[])=>change({placements:[...all.filter(k=>k.split(':')[0]!==net),...v].join(',')});
     return <section className="rounded-lg border p-3" key={net}>
      <div className="flex items-center justify-between gap-2">
       <strong>{label} · {active?'Mặc định':selected.length}</strong>
       {(active||selected.length>0)&&<button type="button" onClick={()=>put([])}>Bỏ chọn</button>}
      </div>
      {active&&<small>Meta tự chọn vị trí trên {label}. Chọn một ô để giới hạn vị trí.</small>}
      <div className="grid gap-2 pt-2 sm:grid-cols-2">{Object.entries(positions).map(([k,name])=>{
       const key=net+':'+k,on=selected.includes(key),why=restriction(s,key);
       return <label key={k} style={{display:'flex',alignItems:'center',gap:8,opacity:why&&!on?0.65:1}}>
        <input type="checkbox" style={{width:16}} disabled={!!why&&!on} checked={on} onChange={()=>put(on?selected.filter(v=>v!==key):[...selected,key])}/>
        <span>{name}{why&&<small style={{display:'block'}}>{why}</small>}</span>
       </label>
      })}</div>
     </section>
    })}
   </>:<small>{mode==='automatic'?'Xóa giới hạn nền tảng, thiết bị và vị trí khi lập nhóm. Giữ nguyên đối tượng địa lý.':'Giữ vị trí của đối tượng. Nếu không có giới hạn, Meta chọn vị trí.'}</small>}
   {error&&<p role="alert" className="text-amber-500">{error}</p>}
  </div>
 </details>
}
