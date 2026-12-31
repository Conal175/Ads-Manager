import {isDeepStrictEqual} from 'node:util';
import {requirePlan,type Plan} from './paused-plan';
export type Chain={campaign:string;group:string;item:string};
export function chainKeys(x:Chain):Chain{
 const {campaign,group,item}=x;
 requirePlan([campaign,group,item].every(k=>typeof k==='string'&&/^[a-f0-9-]{36}$/.test(k)),'Mã lô không hợp lệ.');
 return {campaign,group,item};
}
type Stored={status?:string;plan:Plan&{batch:Chain};campaign_id:string;adset_id:string};
export function parents(plan:Stored['plan'],rows:Stored[]){
 const shared=rows.filter(r=>r.plan.batch.campaign===plan.batch.campaign);
 requirePlan(!rows.some(r=>r.status!=='rejected'&&r.plan.batch.item===plan.batch.item),'Bài đã được tạo. Kiểm tra lịch sử.');
 const first=shared[0];
 if(!first)return {};
 const campaign=(p:Plan)=>[p.accountId,p.campaignName,p.objective,p.cbo,p.cbo?p.dailyBudgetMinor:null];
 const group=(p:Plan)=>[p.mode,p.goal,p.promoted,p.frequency,p.clickDays,p.adsetName,p.target,p.pixel,p.event,p.pageId,p.dailyBudgetMinor];
 requirePlan(isDeepStrictEqual(campaign(plan),campaign(first.plan)),'Thiết lập chiến dịch đã thay đổi. Hãy nhân bản thành chiến dịch mới.');
 const match=shared.find(r=>r.adset_id&&r.plan.batch.group===plan.batch.group);
 requirePlan(!match||isDeepStrictEqual(group(plan),group(match.plan)),'Nhóm đã thay đổi. Hãy nhân bản nhóm mới.');
 return {campaign:first.campaign_id,adset:match?.adset_id};
}
