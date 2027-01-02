import type {LauncherFlowType} from '@/types/domain';
import {restoreObjective} from '@/lib/launcher-objectives';
import {restoreLauncherSettings} from '@/lib/launcher-settings';

/** Restore a draft without carrying any values from the previously open form. */
export function restoreLauncherDraft(flow:unknown, payload:unknown) {
 const p=payload && typeof payload==='object' && !Array.isArray(payload) ? payload as Record<string,unknown> : {};
 const text=(v:unknown)=>typeof v==='string'?v:'';
 const strings=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
 const flowType:LauncherFlowType=flow==='flow2_post_id'||flow==='flow3_video_id'?flow:'flow1_drive';
 const objective=restoreObjective(p.objective);
 const inactive=p.inactiveSourceInputs && typeof p.inactiveSourceInputs==='object' && !Array.isArray(p.inactiveSourceInputs) ? p.inactiveSourceInputs as Record<string,unknown> : {};
 const postFlow=flowType==='flow2_post_id';
 // A temporarily unavailable or incompatible selection is retained only as draft data.
 // An explicit active creative (for example from a copied draft) always wins.
 const creativeValue=postFlow && typeof inactive.creativeId==='string' ? inactive.creativeId : p.creativeId ?? inactive.unverifiedCreativeId;

 return {
  advancedSettings:restoreLauncherSettings(p.advancedSettings),
  flowType,objective,productCode:text(p.productCode),adAccountMetaId:postFlow && typeof inactive.singleAccountId==='string' ? inactive.singleAccountId : text(p.adAccountMetaId),
  adAccountIds:!postFlow && Array.isArray(inactive.multiAccountIds) ? strings(inactive.multiAccountIds) : strings(p.adAccountIds),pageMetaId:text(p.pageMetaId),
  creativeId:typeof creativeValue==='number' && Number.isSafeInteger(creativeValue) && creativeValue>0?String(creativeValue):text(creativeValue),
  effectiveObjectStoryId:!postFlow && typeof inactive.effectiveObjectStoryId==='string' ? inactive.effectiveObjectStoryId : text(p.effectiveObjectStoryId),targetPresetCodes:strings(p.targetPresetCodes),messagePresetCode:text(p.messagePresetCode),
  copyVersion:text(postFlow && typeof inactive.copyVersion==='string' ? inactive.copyVersion : p.copyVersion),primaryText:text(postFlow && typeof inactive.primaryText==='string' ? inactive.primaryText : p.primaryText),headline:text(postFlow && typeof inactive.headline==='string' ? inactive.headline : p.headline),ctaType:text(p.ctaType),
  dailyBudget:typeof p.dailyBudget==='number'&&Number.isFinite(p.dailyBudget)&&p.dailyBudget>=0?p.dailyBudget:0,
 };
}
