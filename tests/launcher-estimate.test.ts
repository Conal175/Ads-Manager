import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateDraftBudget} from '../src/lib/launcher-estimate';
import {emptyLauncherSettings} from '../src/lib/launcher-settings';
const ids=['act_1','1','2'];
const accounts=['1','2'].map(metaId=>({metaId,currency:'VND'}));
const plan={...emptyLauncherSettings(),campaignMode:'new',budgetLevel:'adset',budgetType:'lifetime',budgetAmount:'300000'};
test('deduplicate accounts, ignore inactive amounts and distinguish periods',()=>{
 assert.match(estimateDraftBudget(ids,accounts,plan,50000),/100.000 VNĐ mỗi ngày/);
 assert.match(estimateDraftBudget(ids,accounts,{...plan,budgetLevel:'campaign'},50000),/600.000 VNĐ trọn đời/);
});
test('unknown or mixed currency never gives a combined total',()=>{
 for(const currency of [null,'USD'])assert.match(estimateDraftBudget(ids,[accounts[0],{metaId:'2',currency}],plan,50000),/Chỉ tính tổng/);
});
