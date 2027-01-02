import {emptyLauncherSettings,restoreLauncherSettings} from './launcher-settings';
import {restoreObjective} from './launcher-objectives';

export const quickSteps = [
 {index:0,label:'Cấu hình'}, {index:3,label:'Nội dung'}, {index:5,label:'Kiểm tra'}
];
export function quickIndex(step:number){return step===5?5:step===3?3:0;}

export function quickDefaults(website=false){
 return {...emptyLauncherSettings(),buyingType:'AUCTION',campaignMode:'new',budgetLevel:'adset',budgetType:'daily',
  destinationType:website?'website':'messaging',messagingChannel:website?'':'messenger',
  placementMode:'manual',devices:'mobile',placements:'facebook',locations:'Mông Cổ',genders:'all',
  optimization:website?'Lượt chuyển đổi':'Cuộc trò chuyện',conversionEvent:website?'Purchase':''};
}

// Templates intentionally exclude account IDs, Page, dates, content, and existing campaigns.
export function campaignTemplate(raw:Record<string,unknown>){
 const settings=restoreLauncherSettings(raw.advancedSettings);
 const text=(v:unknown)=>typeof v==='string'?v:'';
 for(const key of ['imageAccount','imageHashes','metaVideoId','videoAccount','campaignId','campaignAccountId','campaignName','adsetName','adName','startTime','endTime','instagramId','creativeNotes','description'] as const)settings[key]='';
 settings.campaignMode='new';
 return {productCode:text(raw.productCode),objective:restoreObjective(raw.objective),advancedSettings:settings,
  dailyBudget:typeof raw.dailyBudget==='number' && Number.isSafeInteger(raw.dailyBudget) && raw.dailyBudget>=0 ? raw.dailyBudget:0,
  targetPresetCodes:Array.isArray(raw.targetPresetCodes)?raw.targetPresetCodes.filter((v):v is string=>typeof v==='string'):[],
  messagePresetCode:text(raw.messagePresetCode),ctaType:text(raw.ctaType)};
}
