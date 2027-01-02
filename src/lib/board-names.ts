import {launchGoal} from './report-identity';
import {mediaAdName} from './launcher-naming';
import type {Entry,Draft} from './launcher-board';
import type {CreativeDTO} from '../types/domain';
export function todayCode(date=new Date()){
 return date.toLocaleDateString('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit'}).replace('/','');
}
export function campTitle(p:Draft,code:string){
 const s=p.advancedSettings;
 const goal=s.optimization==='Lượt mua qua tin nhắn'?'PURCHASES':s.optimization==='ThruPlay'?'VIDEO':s.optimization==='Tương tác bài viết'?'ENGAGE':p.objective==='OUTCOME_TRAFFIC'?'TRAFFIC':launchGoal(p.objective,s.destinationType,s.conversionEvent)||({OUTCOME_LEADS:'LEAD',OUTCOME_APP_PROMOTION:'APP'} as Record<string,string>)[p.objective]||'ENGAGE';
 return [todayCode(),goal,p.productCode.toUpperCase()==='GI'?'Gi':p.productCode,s.structure||'11',code].join('_');
}
export function sheetNames(rows:Entry[],numbers:Record<string,string>,media:CreativeDTO[]){
 return rows.map(r=>{
  const code=numbers[r.campaign];
  if(!code||r.done||r.hold)return r;
  const p={...r.p},s=p.advancedSettings,groups=[...new Set(rows.filter(x=>x.campaign===r.campaign).map(x=>x.group))];
  const a=p.metaResources.find(x=>x.kind==='audiences')?.name||String((p.targetPresetCodes as string[])?.[0]||'');
  const group=code+(groups.length>1?'.'+(groups.indexOf(r.group)+1):'');
  const target=s.targetLabel||a.match(/Broad|Interest|Retarget/i)?.[0]||a.replaceAll('_','-')||'Broad';
  const age=s.ageLabel||a.match(/\d{2}-\d{2}/)?.[0]||[s.ageMin,s.ageMax].filter(Boolean).join('-')||'All';
  const region=s.regionLabel||a.match(/Tỉnh|Mông Cổ/i)?.[0]||s.locations||'All';
  const mediaRow=media.find(m=>m.id===p.creativeId||p.flowType==='flow2_post_id'&&m.posts?.some(x=>x.effectiveObjectStoryId===p.effectiveObjectStoryId));
  const campaignName=campTitle(p,code);
  const groupName=[group,target,age,region].join('_');
  const ad=mediaRow?mediaAdName(p.productCode,mediaRow.creativeCode,mediaRow.mediaType,mediaRow.driveFileId?mediaRow.fileName:null)||[p.productCode.toUpperCase(),mediaRow.creativeCode,mediaRow.mediaType.toLowerCase()==='video'?'VID':'IMG'].join('_'):p.generatedAdName.replace(/ · Bản sao/g,'');
  p.generatedCampaignName=s.campaignName||campaignName;
  p.generatedAdsetName=s.adsetName||groupName;
  p.generatedAdName=s.adName||ad;
  return {...r,p,code};
 });
}
export async function allocate(rows:Entry[],media:CreativeDTO[]){
 const numbers:Record<string,string>={};
 for(const r of rows)if(r.code)numbers[r.campaign]=r.code;
 const ids=[...new Set(rows.map(x=>x.campaign))].filter(id=>!numbers[id]);
 if(ids.length){
  const res=await fetch('/api/launcher/templates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'numbers',ids})});
  const data=await res.json();
  if(!res.ok||ids.some(id=>!/^C\d+$/.test(data.numbers?.[id])))throw Error('Không cấp được mã chiến dịch. Thử lại.');
  Object.assign(numbers,data.numbers);
 }
 return sheetNames(rows,numbers,media);
}
