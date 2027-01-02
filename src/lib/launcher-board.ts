import {ctas,imageProblem,isImage,setupProblem} from './launcher-options';
import type {CreativeDTO} from '../types/domain';
import type {Resource} from './launcher-resources';
import {restoreLauncherSettings} from './launcher-settings';
export type Draft=Record<string,unknown>&{
 adAccountIds:string[];productCode:string;pageMetaId:string;objective:string;flowType:string;creativeId?:number;
 advancedSettings:ReturnType<typeof restoreLauncherSettings>;dailyBudget:string|number;metaResources:Resource[];
 generatedCampaignName:string;generatedAdsetName:string;generatedAdName:string;primaryText:string;headline:string;effectiveObjectStoryId:string
};
export type Entry={code?:string;campaign:string;group:string;item:string;p:Draft;done?:boolean;hold?:boolean};
export type Level='campaign'|'group'|'item';
export const uuid=()=>crypto.randomUUID();
export const single=(a:string)=>a.replace(/^act_/,'');
export function totals(rows:Entry[]){
 const c=new Set<string>(),g=new Set<string>();
 let budget=0,unknown=0;
 for(const {campaign,group,p} of rows){
  const s=p.advancedSettings,cbo=s.budgetLevel==='campaign';
  if(!(cbo?c.has(campaign):g.has(group))){
   const v=Number(cbo?s.budgetAmount:p.dailyBudget);
   if((cbo?s.budgetType!=='daily':s.groupPeriod==='lifetime')||!(v>0))unknown++;else budget+=v;
  }
  c.add(campaign);g.add(group);
 }
 return {campaigns:c.size,groups:g.size,budget,unknown};
}
export function mediaDraft(p:Draft,m:CreativeDTO):Draft{
 return {...p,mediaCode:m.creativeCode,creativeId:m.id,flowType:'flow1_drive',effectiveObjectStoryId:'',generatedAdName:m.creativeCode,
 metaResources:p.metaResources.filter(x=>x.kind!=='videos'),advancedSettings:{...p.advancedSettings,metaVideoId:'',videoAccount:'',imageHashes:'',imageAccount:'',creativeFormat:''}};
}
export function distribute(base:Draft,media:CreativeDTO[],texts:string[],cross:boolean,perGroup:number,perCampaign:number){
 const rows:Entry[]=[];
 const units=media.length?media.map(m=>mediaDraft(base,m)):[base];
 const variants=units.flatMap((p,i)=>!texts.length?[p]:(cross?texts:[texts[i%texts.length]]).map(primaryText=>({...p,primaryText})));
 for(const account of base.adAccountIds){
  let campaign='',group='';
  variants.forEach((p,i)=>{
   const index=Math.floor(i/perGroup),ci=Math.floor(index/perCampaign);
   if(i%perGroup===0){group=uuid();if(index%perCampaign===0)campaign=uuid()}
   rows.push({campaign,group,item:uuid(),p:{...p,adAccountIds:[account],adAccountMetaId:account,
   metaResources:p.metaResources.filter(x=>!x.account||single(x.account)===single(account)),
   generatedCampaignName:p.generatedCampaignName+(ci?'_'+(ci+1):''),
   generatedAdsetName:p.generatedAdsetName+(index?'_'+(index+1):''),
   generatedAdName:p.generatedAdName+(variants.length>1?'_'+(i+1):'')}});
  });
 }
 return rows;
}
export function duplicate(rows:Entry[],level:Level){
 const ids=new Map<string,string>();
 function copy(k:string){if(!ids.has(k))ids.set(k,uuid());return ids.get(k)!}
 return rows.map(({p,campaign,group})=>({campaign:level==='campaign'?copy(campaign):campaign,group:level==='item'?group:copy(group),item:uuid(),p:{...p,
 generatedCampaignName:p.generatedCampaignName+(level==='campaign'?' · Bản sao':''),
 generatedAdsetName:p.generatedAdsetName+(level==='group'?' · Bản sao':''),
 generatedAdName:p.generatedAdName+(level==='item'?' · Bản sao':'')}}));
}
export function issue(p:Draft){
 const s=p.advancedSettings;
 if(!p.productCode||!p.pageMetaId||!p.adAccountIds[0])return 'Thiếu sản phẩm, Trang hoặc tài khoản';
 if(s.campaignMode!=='new')return 'Chiến dịch có sẵn chỉ lưu nháp';
 const problem=setupProblem(p.objective,s);
 if(problem)return problem;
 if(s.specialCategories||s.spendingLimit||s.deliverySchedule||s.bidAmount||s.bidStrategy||s.interests||s.languages||s.includedAudiences||s.excludedAudiences||s.excludedLocations||s.instagramId)return 'Thiết lập nâng cao chỉ lưu nháp';
 if(s.startTime||s.endTime||totals([{campaign:'',group:'',item:'',p}]).unknown)return 'Kiểm tra lịch và ngân sách ngày';
 if(p.flowType==='flow2_post_id')return p.effectiveObjectStoryId?'':'Thiếu Post ID';
 if(p.ctaType&&!ctas(s.destinationType,p.objective).includes(String(p.ctaType)))return 'Nút hành động không phù hợp với đích đến';
 if(isImage(s))return imageProblem(s,single(p.adAccountIds[0]))||(!p.primaryText.trim()?'Thiếu nội dung':'');
 return !(p.creativeId||s.metaVideoId)?'Thiếu video':!p.primaryText.trim()?'Thiếu nội dung':'';
}
export function changeScope(rows:Entry[],level:Level,key:string,draft:Draft){
 const original=rows.find(x=>x[level]===key)!;
 const p=original.p;
 if(draft.adAccountIds.length!==1||single(draft.adAccountIds[0])!==single(p.adAccountIds[0])||p.productCode!==draft.productCode)throw Error('Đổi tài khoản hoặc sản phẩm bằng cách tạo chiến dịch mới.');
 const names={campaign:'generatedCampaignName',group:'generatedAdsetName',item:'generatedAdName'} as const;
 const fields={
 campaign:['objective','budgetLevel','budgetType','budgetAmount'],
 group:['targetPresetCodes','dailyBudget','groupPeriod','groupTotal','endTime','pageMetaId'],
 item:['mediaCode','creativeId','flowType','primaryText','headline','ctaType','copyVersion','effectiveObjectStoryId','messagePresetCode','inactiveSourceInputs']
 };
 const campaign=['structure','campaignMode','campaignId','campaignAccountId','campaignName','specialCategories','budgetLevel','budgetType','budgetAmount','spendingLimit','buyingType'];
 const item=['enhancements','imageHashes','imageAccount','metaVideoId','videoAccount','adName','description','creativeFormat','creativeNotes','instagramId','trackingUrl'];
 return rows.map(row=>{
  if(row[level]!==key)return row;
  if(row.done||row.hold)throw Error('Đã gửi hoặc cần đối chiếu. Nhân bản để chỉnh sửa.');
  const next={...row.p,[names[level]]:draft[names[level]],advancedSettings:{...row.p.advancedSettings}};
  for(const k of fields[level])next[k]=draft[k];
  for(const [k,v] of Object.entries(draft.advancedSettings)){
   if((campaign.includes(k)?'campaign':item.includes(k)?'item':'group')===level)Object.assign(next.advancedSettings,{[k]:v});
  }
  if(level==='item')next.advancedSettings.utmMode=draft.advancedSettings.utmMode;
  if(level==='campaign'&&(row.p.objective!==draft.objective||row.p.advancedSettings.destinationType!==draft.advancedSettings.destinationType)){
   next.ctaType=draft.ctaType;
   for(const k of ['destinationType','messagingChannel','optimization','conversionEvent','pixelOrDatasetId','destinationUrl','formId','appId','storeUrl','deepLink','frequencyDays','frequencyCount','attribution'] as const)next.advancedSettings[k]=draft.advancedSettings[k];
  }
  if(level==='group'&&row.p.advancedSettings.destinationType!==draft.advancedSettings.destinationType)next.ctaType=draft.ctaType;
  if(level==='item'&&row.p.advancedSettings.destinationType!=='messaging')next.pageMetaId=draft.pageMetaId;
  const matches=(x:Resource)=>level==='item'?['videos','flows','greetings'].includes(x.kind):level==='group'&&['pixels','audiences'].includes(x.kind);
  next.metaResources=[...row.p.metaResources.filter(x=>!matches(x)),...draft.metaResources.filter(matches)];
  if(next.pageMetaId!==row.p.pageMetaId||next.advancedSettings.destinationType!=='messaging'||next.flowType==='flow2_post_id'){
   next.metaResources=next.metaResources.filter(t=>t.kind!=='greetings'&&t.kind!=='flows');
   next.messagePresetCode='';
  }
  return {...row,p:next};
 });
}

export function distinctNames(rows:Entry[],added:Entry[]){
 const used=new Set<string>(),mapped=new Map<string,string>();
 return [...rows,...added].map(row=>{
  const p={...row.p};
  for(const [key,scope,field] of [[row.campaign,p.adAccountIds[0],'generatedCampaignName'],[row.group,row.campaign,'generatedAdsetName'],[row.item,row.group,'generatedAdName']] as const){
   let name=mapped.get(key);
   if(!name){
    name=p[field];let suffix=1;
    while(used.has(scope+'|'+name))name=p[field]+'_'+(++suffix);
    mapped.set(key,name);used.add(scope+'|'+name);
   }
   p[field]=name;
  }
  return rows.includes(row)?row:{...row,p};
 });
}
