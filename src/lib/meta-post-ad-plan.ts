/**
 * Narrow, server-side building block for a PAUSED post-ID traffic ad.
 * Not a public endpoint. A caller must first implement durable actor-bound review,
 * account authorization, one-time claim, history, and uncertain-outcome blocking.
 */
export type PostAdPlan = {
 accountId:string; pageId:string; postId:string;
 campaignName:string; adsetName:string; adName:string;
 dailyBudgetMinor:number; country:string;
};
export type AdCreateStep = {stage:'campaign'|'adset'|'creative'|'ad';path:string;params:Record<string,string>};
const id=/^\d{1,30}$/;
const name=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=200&&!/[\u0000-\u001f\u007f]/.test(x);
export function validatePostAdPlan(input:PostAdPlan):string|null {
 if(!input || !id.test(input.accountId) || !id.test(input.pageId) || !id.test(input.postId))return 'ID tài khoản, Trang hoặc bài viết không hợp lệ.';
 if(!name(input.campaignName)||!name(input.adsetName)||!name(input.adName))return 'Tên phải từ 1 đến 200 ký tự, không có ký tự điều khiển.';
 if(!Number.isSafeInteger(input.dailyBudgetMinor)||input.dailyBudgetMinor<1||input.dailyBudgetMinor>100000000000)return 'Ngân sách theo đơn vị nhỏ nhất của tài khoản không hợp lệ.';
 if(typeof input.country!=='string'||! /^[A-Z]{2}$/.test(input.country))return 'Mã quốc gia không hợp lệ.';
 return null;
}
/** Each request is reconstructed from the validated plan, never from arbitrary client parameters. */
export function postAdStep(plan:PostAdPlan,stage:AdCreateStep['stage'],created:{campaign?:string;adset?:string;creative?:string}):AdCreateStep {
 const invalid=validatePostAdPlan(plan);if(invalid)throw Error(invalid);
 const account=`act_${plan.accountId}`;
 if(stage==='campaign')return {stage,path:`${account}/campaigns`,params:{name:plan.campaignName,objective:'OUTCOME_TRAFFIC',status:'PAUSED',special_ad_categories:'[]'}};
 if(stage==='adset'){
  if(!created.campaign||!id.test(created.campaign))throw Error('Chưa có ID chiến dịch.');
  return {stage,path:`${account}/adsets`,params:{name:plan.adsetName,campaign_id:created.campaign,daily_budget:String(plan.dailyBudgetMinor),billing_event:'IMPRESSIONS',optimization_goal:'LINK_CLICKS',targeting:JSON.stringify({geo_locations:{countries:[plan.country]}}),status:'PAUSED'}};
 }
 if(stage==='creative')return {stage,path:`${account}/adcreatives`,params:{name:`Creative - ${plan.adName}`.slice(0,200),object_story_id:`${plan.pageId}_${plan.postId}`}};
 if(stage==='ad'){
  if(!created.adset||!id.test(created.adset)||!created.creative||!id.test(created.creative))throw Error('Chưa có ID nhóm hoặc nội dung.');
  return {stage,path:`${account}/ads`,params:{name:plan.adName,adset_id:created.adset,creative:JSON.stringify({creative_id:created.creative}),status:'PAUSED'}};
 }
 throw Error('Bước không hợp lệ.');
}
