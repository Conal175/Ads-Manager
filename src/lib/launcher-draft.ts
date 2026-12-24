import type {LauncherFlowType} from '@/types/domain';
import {restoreLauncherSettings} from '@/lib/launcher-settings';

/** Restore a draft without carrying any values from the previously open form. */
export function restoreLauncherDraft(flow:unknown, payload:unknown) {
 const p=payload && typeof payload==='object' && !Array.isArray(payload) ? payload as Record<string,unknown> : {};
 const text=(v:unknown)=>typeof v==='string'?v:'';
 const strings=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
 const flowType:LauncherFlowType=flow==='flow2_post_id'||flow==='flow3_video_id'?flow:'flow1_drive';
 const objective:'MESSAGES'|'CONVERSIONS'|'TRAFFIC'=p.objective==='CONVERSIONS'||p.objective==='TRAFFIC'?p.objective:'MESSAGES';
 return {
  advancedSettings:restoreLauncherSettings(p.advancedSettings),
  flowType,objective,productCode:text(p.productCode),adAccountMetaId:text(p.adAccountMetaId),
  adAccountIds:strings(p.adAccountIds),pageMetaId:text(p.pageMetaId),
  creativeId:typeof p.creativeId==='number' && Number.isSafeInteger(p.creativeId) && p.creativeId>0?String(p.creativeId):text(p.creativeId),
  effectiveObjectStoryId:text(p.effectiveObjectStoryId),targetPresetCodes:strings(p.targetPresetCodes),messagePresetCode:text(p.messagePresetCode),
  copyVersion:text(p.copyVersion),primaryText:text(p.primaryText),headline:text(p.headline),ctaType:text(p.ctaType),
  dailyBudget:typeof p.dailyBudget==='number'&&Number.isFinite(p.dailyBudget)&&p.dailyBudget>=0?p.dailyBudget:0,
 };
}
