import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runPreflightChecks, type PreflightInput} from '../src/lib/meta-errors';

const base:PreflightInput={flowType:'flow1_drive',objective:'MESSAGES',dailyBudget:100000,dailyBudgetSafetyCap:500000,adAccountMetaId:'123',adAccountIds:['123'],accountStatuses:[{id:'123',status:1}],pageMetaId:'456',ctaType:'SEND_MESSAGE',productCode:'SP01',targetPresetCodes:['T'],hasCreative:true,creativeFileSizeMb:20};
const ids=(input:PreflightInput)=>runPreflightChecks(input).checks.map(c=>c.id);
test('missing creative or missing size never claims a safe Drive size',()=>{
 const missing=ids({...base,hasCreative:false,creativeFileSizeMb:undefined});
 assert(missing.includes('drive_creative_missing'));assert(!missing.includes('drive_size_ok'));
 const unknown=ids({...base,creativeFileSizeMb:0});assert(unknown.includes('drive_size_unknown'));assert(!unknown.includes('drive_size_ok'));
});
test('all selected accounts are checked and unknown status is not healthy',()=>{
 const checks=ids({...base,adAccountIds:['123','789','999'],accountStatuses:[{id:'123',status:1},{id:'789',status:2},{id:'999',status:null}]});
 assert(checks.includes('ad_account_unhealthy'));assert(checks.includes('ad_account_unknown'));assert(!checks.includes('ad_account_ok'));
});
test('Post ID requires numeric page and post and selected page',()=>{
 const r=runPreflightChecks({...base,flowType:'flow2_post_id',pageMetaId:'',effectiveObjectStoryId:'bad_post'});
 assert(r.checks.some(c=>c.id==='post_id_invalid'));assert(r.checks.some(c=>c.id==='page_missing'));assert.equal(r.canLaunch,false);
});
test('cached Video ID is checked and real launch is never asserted',()=>{
 const r=runPreflightChecks({...base,flowType:'flow3_video_id',hasCachedVideo:false});
 assert(r.checks.some(c=>c.id==='video_cache_missing'));assert(r.checks.some(c=>c.id==='not_connected'));assert.equal(r.canLaunch,false);
});

test('missing CTA is not silently treated as an accepted CTA',()=>{
 const result=runPreflightChecks({...base,ctaType:''});
 assert(result.checks.some(c=>c.id==='cta_missing'&&c.level==='error'));
 assert(!result.checks.some(c=>c.id==='cta_ok'));
});
test('budget scope, cap and end time are checked independently',()=>{
 const plan:PreflightInput={...base,budgetLevel:'campaign',budgetType:'daily',budgetAmount:'600000'};
 assert(ids({...plan,budgetLevel:''}).includes('budget_level'));
 assert(ids(plan).includes('campaign_cap'));
 assert(ids({...plan,budgetType:'lifetime'}).includes('campaign_end'));
 assert(ids({...plan,budgetType:'lifetime',endTime:'2027-02-01T18:00'}).includes('campaign_budget_unverified'));
 assert(ids({...plan,budgetAmount:'1e5'}).includes('campaign_budget_missing'));
});

test('ABO lifetime requires an amount and end time independently of the inactive daily amount',()=>{
 const p={...base,budgetLevel:'adset',groupPeriod:'lifetime',dailyBudget:0};
 assert(ids(p).includes('group_total'));
 assert(ids(p).includes('group_end'));
 const ok=ids({...p,groupTotal:'500000',endTime:'2031-01-01T12:00'});
 assert(!ok.some(id=>['budget_min','group_end','group_total'].includes(id)));
});
