import {campaignTemplate} from './launcher-quick';
import {restoreSelectedAccountIds} from './launcher-account-selection';
import {scopedResources} from './launcher-resources';
export function personalTemplate(raw:Record<string,unknown>){
 const base=campaignTemplate(raw);
 base.advancedSettings.description=typeof (raw.advancedSettings as {description?:unknown})?.description==='string'?(raw.advancedSettings as {description:string}).description.slice(0,10000):'';
 const adAccountIds=restoreSelectedAccountIds(raw).map(id=>id.replace(/^act_/,'')).filter(id=>/^\d{1,30}$/.test(id));
 const pageMetaId=typeof raw.pageMetaId==='string'&&/^\d{1,30}$/.test(raw.pageMetaId)?raw.pageMetaId:'';
 const messenger=base.advancedSettings.destinationType==='messaging';
 const metaResources=scopedResources(raw.metaResources,adAccountIds,pageMetaId,messenger).map(r=>({...r,text:''}));
 const scope=['campaign','group','item','all'].find(k=>k===raw.templateScope);
 const copy=scope==='item'||scope==='all';
 const content=(v:unknown)=>typeof v==='string'?v.slice(0,10000):'';
 return {...base,...(scope?{templateScope:scope}:{}),...(copy?{primaryText:content(raw.primaryText),headline:content(raw.headline)}:{}),adAccountIds,pageMetaId,metaResources,editorMode:raw.editorMode==='quick'?'quick':'advanced',
  messagePresetCode:messenger?base.messagePresetCode:'',flowType:raw.flowType==='flow2_post_id'?'flow2_post_id':'flow1_drive'};
}
